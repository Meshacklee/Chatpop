import { useState, useEffect, useCallback, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  serverTimestamp, 
  orderBy, 
  doc, 
  updateDoc,
  arrayUnion,
  getDoc,
  getDocs,
  setDoc,
  limit,
  Timestamp
} from 'firebase/firestore';
import { auth, db, COLLECTIONS } from './firebase';
import { Message, ChatRoom, UserProfile } from '../types';
import { encryptionService } from './crypto';

export const useChat = () => {
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [activeRoom, setActiveRoom] = useState<ChatRoom | null>(null);
  const [currentUserProfile, setCurrentUserProfile] = useState<UserProfile | null>(null);
  const [typingUsers, setTypingUsers] = useState<Record<string, boolean>>({});
  const [onlineUsers, setOnlineUsers] = useState<Record<string, boolean>>({});
  const [otherUserProfiles, setOtherUserProfiles] = useState<Record<string, any>>({});
  
  const socketRef = useRef<Socket | null>(null);

  // Initialize keypair from localStorage or generate new
  useEffect(() => {
    const storedKeys = localStorage.getItem('chat_pop_keys');
    if (storedKeys) {
      // Keys exist
    } else {
      const keys = encryptionService.generateKeyPair();
      localStorage.setItem('chat_pop_keys', JSON.stringify(keys));
    }
  }, []);

  const getKeys = () => {
    const keys = localStorage.getItem('chat_pop_keys');
    return keys ? JSON.parse(keys) : null;
  };

  // Socket connection
  useEffect(() => {
    if (!auth.currentUser) return;

    socketRef.current = io();
    const socket = socketRef.current;

    socket.on('connect', () => {
      socket.emit('register', auth.currentUser?.uid);
    });

    socket.on('typing-indicator', ({ roomId, userId, isTyping }) => {
      if (activeRoom?.id === roomId) {
        setTypingUsers(prev => ({ ...prev, [userId]: isTyping }));
      }
    });

    socket.on('user-status', ({ userId, status }) => {
      setOnlineUsers(prev => ({ ...prev, [userId]: status === 'online' }));
    });

    return () => {
      socket.disconnect();
    };
  }, [auth.currentUser, activeRoom?.id]);

  // Load User Profile
  useEffect(() => {
    if (!auth.currentUser) return;

    const unsub = onSnapshot(doc(db, COLLECTIONS.USERS, auth.currentUser.uid), (doc) => {
      if (doc.exists()) {
        setCurrentUserProfile(doc.data() as UserProfile);
      }
    });

    return unsub;
  }, [auth.currentUser]);

  // Load Rooms
  useEffect(() => {
    if (!auth.currentUser) return;

    const q = query(
      collection(db, COLLECTIONS.ROOMS),
      where('members', 'array-contains', auth.currentUser.uid),
      orderBy('updatedAt', 'desc')
    );

    const unsub = onSnapshot(q, (snapshot) => {
      const roomData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }) as ChatRoom);
      setRooms(roomData);
    });

    return unsub;
  }, [auth.currentUser]);

  // Efficient batch profile fetching
  useEffect(() => {
    if (rooms.length === 0) return;

    const uidsToFetch = new Set<string>();
    rooms.forEach(room => {
      room.members.forEach(uid => {
        if (!otherUserProfiles[uid] && uid !== auth.currentUser?.uid) {
          uidsToFetch.add(uid);
        }
      });
    });

    if (uidsToFetch.size === 0) return;

    const fetchProfiles = async () => {
      const uids = Array.from(uidsToFetch);
      for (let i = 0; i < uids.length; i += 30) {
        const batch = uids.slice(i, i + 30);
        const q = query(collection(db, COLLECTIONS.USERS), where('userId', 'in', batch));
        const snap = await getDocs(q);
        const newProfiles: Record<string, any> = {};
        snap.docs.forEach(doc => {
          const data = doc.data();
          newProfiles[data.userId] = data;
        });
        setOtherUserProfiles(prev => ({ ...prev, ...newProfiles }));
      }
    };

    fetchProfiles();
  }, [rooms, auth.currentUser?.uid]);

  // Load Messages for active room
  useEffect(() => {
    if (!activeRoom || !auth.currentUser) {
      setMessages([]);
      return;
    }

    const q = query(
      collection(db, COLLECTIONS.ROOMS, activeRoom.id, COLLECTIONS.MESSAGES),
      orderBy('createdAt', 'desc'),
      limit(50)
    );

    const unsub = onSnapshot(q, (snapshot) => {
      const msgData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }) as Message).reverse();
      setMessages(msgData);

      // Mark as read
      msgData.forEach(msg => {
        if (!msg.readBy.includes(auth.currentUser!.uid)) {
          updateDoc(doc(db, COLLECTIONS.ROOMS, activeRoom.id, COLLECTIONS.MESSAGES, msg.id), {
            readBy: arrayUnion(auth.currentUser!.uid)
          });
        }
      });
    });

    socketRef.current?.emit('join-room', activeRoom.id);

    return () => {
      unsub();
      socketRef.current?.emit('leave-room', activeRoom.id);
    };
  }, [activeRoom, auth.currentUser]);

  const sendMessage = async (content: string, type: Message['type'] = 'text') => {
    if (!activeRoom || !auth.currentUser) return;

    let encryptedContent = content;
    let nonce = '';

    if (activeRoom.type === 'private') {
      const otherUserId = activeRoom.members.find(id => id !== auth.currentUser!.uid);
      if (otherUserId) {
        const otherUserDoc = await getDoc(doc(db, COLLECTIONS.USERS, otherUserId));
        if (otherUserDoc.exists()) {
          const otherPublicKey = otherUserDoc.data().publicKey;
          const myKeys = getKeys();
          const sharedSecret = encryptionService.deriveSharedSecret(myKeys.secretKey, otherPublicKey);
          const result = encryptionService.encryptContent(content, sharedSecret);
          encryptedContent = result.encrypted;
          nonce = result.nonce;
        }
      }
    } else {
      // Group chat - simplified for demo: rooms could have a shared key
      // encryptedContent = encryptionService.encryptWithKey(content, activeRoom.id);
    }

    const messageData = {
      roomId: activeRoom.id,
      senderId: auth.currentUser.uid,
      content: encryptedContent,
      nonce,
      type,
      readBy: [auth.currentUser.uid],
      createdAt: serverTimestamp()
    };

    await addDoc(collection(db, COLLECTIONS.ROOMS, activeRoom.id, COLLECTIONS.MESSAGES), messageData);
    
    // Update last message in room
    await updateDoc(doc(db, COLLECTIONS.ROOMS, activeRoom.id), {
      lastMessage: {
        content: type === 'text' ? content.substring(0, 50) : `[${type}]`,
        senderId: auth.currentUser.uid,
        createdAt: serverTimestamp()
      },
      updatedAt: serverTimestamp()
    });
  };

  const setTyping = (isTyping: boolean) => {
    if (!activeRoom || !auth.currentUser) return;
    socketRef.current?.emit('typing', { roomId: activeRoom.id, userId: auth.currentUser.uid, isTyping });
  };

  const decryptMessage = useCallback((msg: Message, otherPublicKey: string) => {
    if (msg.senderId === auth.currentUser?.uid) {
      // In a real app we'd need to decrypt with our own secret + their public key too, or store for self
      // For this sample, we'll try to decrypt it using the same shared secret logic
      const myKeys = getKeys();
      const sharedSecret = encryptionService.deriveSharedSecret(myKeys.secretKey, otherPublicKey);
      return encryptionService.decryptContent(msg.content, msg.nonce || '', sharedSecret) || msg.content;
    }
    
    const myKeys = getKeys();
    const sharedSecret = encryptionService.deriveSharedSecret(myKeys.secretKey, otherPublicKey);
    return encryptionService.decryptContent(msg.content, msg.nonce || '', sharedSecret) || '[Encrypted Message]';
  }, [auth.currentUser?.uid]);

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) return;
    const d = await getDoc(doc(db, COLLECTIONS.USERS, auth.currentUser.uid));
    if (d.exists()) {
      setCurrentUserProfile(d.data() as UserProfile);
    }
  }, [auth.currentUser]);

  return {
    rooms,
    messages,
    activeRoom,
    setActiveRoom,
    currentUserProfile,
    sendMessage,
    setTyping,
    typingUsers,
    onlineUsers,
    otherUserProfiles,
    decryptMessage,
    refreshProfile
  };
};
