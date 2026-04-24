import { useState, useEffect, useMemo } from 'react';
import { auth, db, googleProvider, COLLECTIONS } from './lib/firebase';
import { signInWithPopup, onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, setDoc, serverTimestamp, getDoc, collection, query, where, getDocs, addDoc } from 'firebase/firestore';
import { useChat } from './lib/useChat';
import { encryptionService } from './lib/crypto';
import { 
  MessageCircle, 
  Search, 
  Settings, 
  LogOut, 
  Plus, 
  Users, 
  Send, 
  ShieldCheck, 
  MoreVertical,
  Check,
  CheckCheck,
  Lock,
  Menu,
  ShieldAlert,
  Smile,
  Phone,
  Video,
  Paperclip,
  Mic
} from 'lucide-react';
import { Button } from './components/ui/button';
import { Input } from './components/ui/input';
import { Card } from './components/ui/card';
import { ScrollArea } from './components/ui/scroll-area';
import { Avatar, AvatarFallback, AvatarImage } from './components/ui/avatar';
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from './components/ui/dropdown-menu';
import { Badge } from './components/ui/badge';
import { Dialog, DialogTrigger } from './components/ui/dialog';
import { Sheet, SheetTrigger, SheetContent } from './components/ui/sheet';
import { Toaster } from './components/ui/sonner';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';
import { ProfileSettings } from './components/ProfileSettings';
import { InviteDialog } from './components/InviteDialog';

interface SidebarProps {
  user: any;
  activeRoom: any;
  setActiveRoom: (room: any) => void;
  currentUserProfile: any;
  rooms: any[];
  otherUserProfiles: Record<string, any>;
  onlineUsers: Record<string, boolean>;
  isInviteOpen: boolean;
  setIsInviteOpen: (open: boolean) => void;
  startPrivateChat: (user: any) => void;
  refreshProfile: () => void;
  setIsSidebarOpen?: (open: boolean) => void;
}

const Sidebar = ({ 
  user, 
  activeRoom, 
  setActiveRoom, 
  currentUserProfile, 
  rooms, 
  otherUserProfiles,
  onlineUsers, 
  isInviteOpen, 
  setIsInviteOpen, 
  startPrivateChat, 
  refreshProfile,
  setIsSidebarOpen
}: SidebarProps) => (
  <div className="flex flex-col h-full">
    {/* Sidebar Header */}
    <div className="p-4 border-b border-border bg-background/95 backdrop-blur">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold text-foreground">Chats</h2>
        <Dialog open={isInviteOpen} onOpenChange={setIsInviteOpen}>
          <DialogTrigger 
            render={(props) => (
              <Button {...props} variant="ghost" size="icon" className="h-8 w-8 rounded-full hover:bg-muted">
                <Plus className="w-4 h-4" />
              </Button>
            )}
          />
          <InviteDialog currentUserProfile={currentUserProfile} onTargetUser={startPrivateChat} />
        </Dialog>
      </div>
      
      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input 
          type="text" 
          placeholder="Search chats..." 
          className="w-full bg-muted/50 border-none rounded-full py-2 pl-9 pr-4 text-sm focus:outline-none focus:ring-1 focus:ring-primary/30"
        />
      </div>
    </div>

    {/* Chat List */}
    <ScrollArea className="flex-1 overflow-x-hidden">
      <div className="divide-y divide-border/50">
        {rooms.map((room) => {
          const isActive = activeRoom?.id === room.id;
          const otherUid = room.members.find((id: string) => id !== user.uid);
          const otherProfile = otherUserProfiles[otherUid || ''];
          return (
            <div 
              key={`room-${room.id}`}
              onClick={() => {
                setActiveRoom(room);
                setIsSidebarOpen?.(false);
              }}
              className={`flex items-center gap-3 p-3 cursor-pointer transition-colors ${isActive ? 'bg-muted/60' : 'hover:bg-muted/30'}`}
            >
              <div className="relative shrink-0">
                <Avatar className="h-12 w-12 rounded-full border border-border">
                  <AvatarImage src={otherProfile?.photoURL} />
                  <AvatarFallback className="rounded-full bg-primary/10 text-sm font-bold">{room.name ? room.name[0] : (otherProfile?.displayName?.[0] || 'C')}</AvatarFallback>
                </Avatar>
                {room.type === 'private' && onlineUsers[otherUid || ''] && (
                  <div className="absolute bottom-0 right-0 w-3 h-3 bg-primary rounded-full border-2 border-background"></div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <p className={`font-semibold text-sm truncate ${isActive ? 'text-primary' : 'text-foreground'}`}>
                    {room.type === 'private' ? (otherProfile?.displayName || 'Unknown') : room.name || 'Group Chat'}
                  </p>
                  <span className="text-[10px] text-muted-foreground ml-2 shrink-0">
                    {room.lastMessage?.createdAt ? format(room.lastMessage.createdAt.toDate(), 'HH:mm') : ''}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground truncate mt-0.5">
                  {room.lastMessage ? room.lastMessage.content : 'Start a conversation'}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </ScrollArea>

    {/* User Profile Footer */}
    <div className="p-3 border-t border-border bg-background/95 backdrop-blur">
       <div className="flex items-center gap-3">
          <Avatar className="h-10 w-10 rounded-full border border-border">
            <AvatarImage src={currentUserProfile?.photoURL} />
            <AvatarFallback className="rounded-full bg-muted text-xs font-bold">{currentUserProfile?.displayName?.[0]}</AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold truncate">{currentUserProfile?.displayName}</p>
            <p className="text-xs text-muted-foreground truncate">{currentUserProfile?.status}</p>
          </div>
          <Sheet>
            <SheetTrigger 
              render={(props) => (
                <Button {...props} variant="ghost" size="icon" className="h-9 w-9 rounded-full text-muted-foreground hover:text-foreground">
                  <Settings className="w-4 h-4" />
                </Button>
              )}
            />
            <ProfileSettings profile={currentUserProfile} onUpdate={refreshProfile} />
          </Sheet>
       </div>
    </div>
  </div>
);

export default function App() {
  const [user, setUser] = useState(auth.currentUser);
  const [loading, setLoading] = useState(true);
  const { 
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
  } = useChat();

  const [searchQuery, setSearchQuery] = useState('');
  const [messageInput, setMessageInput] = useState('');
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
  }, []);

  const handleLogin = async () => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const userRef = doc(db, COLLECTIONS.USERS, result.user.uid);
      const userDoc = await getDoc(userRef);

      if (!userDoc.exists()) {
        const keys = encryptionService.generateKeyPair();
        localStorage.setItem('chat_pop_keys', JSON.stringify(keys));
        
        await setDoc(userRef, {
          userId: result.user.uid,
          displayName: result.user.displayName || 'Anonymous',
          photoURL: result.user.photoURL,
          status: 'Available',
          email: result.user.email,
          publicKey: keys.publicKey,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }
      toast.success('Identity Verified');
    } catch (error) {
      toast.error('Identity Verification Failed');
    }
  };

  const startPrivateChat = async (targetUser: any) => {
    const existingRoom = rooms.find(r => 
      r.type === 'private' && r.members.includes(targetUser.userId)
    );

    if (existingRoom) {
      setActiveRoom(existingRoom);
      setIsInviteOpen(false);
      setIsSidebarOpen(false);
      return;
    }

    const roomData = {
      type: 'private',
      members: [user?.uid, targetUser.userId],
      admins: [user?.uid],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    const docRef = await addDoc(collection(db, COLLECTIONS.ROOMS), roomData);
    setActiveRoom({ id: docRef.id, ...roomData } as any);
    setIsInviteOpen(false);
    setIsSidebarOpen(false);
  };

  const currentOtherUser = useMemo(() => {
    if (!activeRoom || !user) return null;
    const otherId = activeRoom.members.find(id => id !== user.uid);
    return otherId || null;
  }, [activeRoom, user]);

  const otherUserProfile = useMemo(() => {
    if (!currentOtherUser) return null;
    return otherUserProfiles[currentOtherUser];
  }, [currentOtherUser, otherUserProfiles]);

  if (loading) return <div className="h-screen w-full flex items-center justify-center bg-background text-primary font-mono select-none">LOAD_CHATPOP_SESSION...</div>;

  if (!user) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-background p-4">
        <Card className="max-w-md w-full p-8 bg-card border-border text-foreground space-y-8 rounded-2xl shadow-xl">
          <div className="text-center space-y-3">
            <div className="w-16 h-16 mx-auto bg-primary/10 rounded-full flex items-center justify-center mb-4">
              <MessageCircle className="w-8 h-8 text-primary" />
            </div>
            <h1 className="text-3xl font-bold text-foreground">Welcome to ChatPoP</h1>
            <p className="text-muted-foreground text-sm">Simple, secure messaging for everyone</p>
          </div>
          <div className="space-y-4">
            <Button onClick={handleLogin} className="w-full bg-primary text-primary-foreground hover:bg-primary/90 rounded-full h-12 text-base font-semibold">
              Sign in with Google
            </Button>
            <div className="flex justify-center gap-6 pt-2">
              <div className="flex flex-col items-center gap-1.5">
                <ShieldCheck className="w-5 h-5 text-primary" />
                <span className="text-xs text-muted-foreground">End-to-end encrypted</span>
              </div>
              <div className="flex flex-col items-center gap-1.5">
                <Lock className="w-5 h-5 text-primary" />
                <span className="text-xs text-muted-foreground">Private & Secure</span>
              </div>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="h-screen w-full flex bg-background text-foreground overflow-hidden font-sans">
      <AnimatePresence>
        {/* Desktop Sidebar */}
        <div key="sidebar-desktop" className="hidden md:flex w-full max-w-[280px] border-r border-border flex-col h-full bg-background shrink-0">
          <Sidebar 
            user={user}
            activeRoom={activeRoom}
            setActiveRoom={setActiveRoom}
            currentUserProfile={currentUserProfile}
            rooms={rooms}
            otherUserProfiles={otherUserProfiles}
            onlineUsers={onlineUsers}
            isInviteOpen={isInviteOpen}
            setIsInviteOpen={setIsInviteOpen}
            startPrivateChat={startPrivateChat}
            refreshProfile={refreshProfile}
          />
        </div>

        {/* Mobile Sidebar (Sheet) */}
        <div key="sidebar-mobile" className="md:hidden">
          <Sheet open={isSidebarOpen} onOpenChange={setIsSidebarOpen}>
            <SheetContent side="left" className="p-0 w-[280px] bg-background border-r border-border rounded-none">
              <Sidebar 
                user={user}
                activeRoom={activeRoom}
                setActiveRoom={setActiveRoom}
                currentUserProfile={currentUserProfile}
                rooms={rooms}
                otherUserProfiles={otherUserProfiles}
                onlineUsers={onlineUsers}
                isInviteOpen={isInviteOpen}
                setIsInviteOpen={setIsInviteOpen}
                startPrivateChat={startPrivateChat}
                refreshProfile={refreshProfile}
                setIsSidebarOpen={setIsSidebarOpen}
              />
            </SheetContent>
          </Sheet>
        </div>

        {/* Chat Window */}
        <div key="chat-window" className="flex-1 flex flex-col h-full bg-background relative overflow-hidden">
          {activeRoom ? (
            <>
              {/* Header */}
              <div className="h-16 flex items-center justify-between px-4 border-b border-border bg-background/95 backdrop-blur z-10 shrink-0">
                <div className="flex items-center gap-3">
                  <Button variant="ghost" size="icon" className="md:hidden text-muted-foreground h-9 w-9">
                    <Menu className="w-5 h-5" />
                  </Button>
                  <div className="relative">
                    <Avatar className="h-10 w-10 rounded-full border border-border">
                      <AvatarImage src={otherUserProfile?.photoURL} />
                      <AvatarFallback className="rounded-full bg-primary/10 text-xs font-bold">{otherUserProfile?.displayName?.[0] || '?'}</AvatarFallback>
                    </Avatar>
                    {onlineUsers[currentOtherUser || ''] && (
                      <div className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-primary rounded-full border-2 border-background"></div>
                    )}
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold">{otherUserProfile?.displayName || 'Unknown User'}</h3>
                    <p className="text-xs text-muted-foreground">
                      {typingUsers[currentOtherUser || ''] ? 'typing...' : onlineUsers[currentOtherUser || ''] ? 'online' : 'offline'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="icon" className="hidden sm:flex h-9 w-9 text-muted-foreground hover:text-primary">
                    <Phone className="w-4 h-4" />
                  </Button>
                  <Button variant="ghost" size="icon" className="hidden sm:flex h-9 w-9 text-muted-foreground hover:text-primary">
                    <Video className="w-4 h-4" />
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger render={(props) => (
                      <Button {...props} variant="ghost" size="icon" className="h-9 w-9 text-muted-foreground hover:text-primary">
                        <MoreVertical className="w-4 h-4" />
                      </Button>
                    )} />
                    <DropdownMenuContent className="bg-background border-border rounded-lg">
                       <DropdownMenuItem className="hover:bg-muted text-sm p-2 cursor-pointer">View Profile</DropdownMenuItem>
                       <DropdownMenuItem className="hover:bg-muted text-sm p-2 cursor-pointer">Search in Chat</DropdownMenuItem>
                       <DropdownMenuItem className="hover:bg-destructive/10 text-destructive text-sm p-2 cursor-pointer">Block User</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>

              {/* Messages Area */}
              <ScrollArea className="flex-1 p-4 sm:p-8">
                <div className="space-y-4 max-w-4xl mx-auto min-h-full">
                  {messages.map((msg, idx) => {
                    const isMe = msg.senderId === user.uid;
                    const otherUid = activeRoom.members.find(id => id !== user.uid);
                    const otherProfile = otherUserProfiles[otherUid || ''];
                    const msgContent = decryptMessage(msg, otherProfile?.publicKey);

                    return (
                      <div key={`msg-${msg.id || idx}`} className={`flex ${isMe ? 'justify-end' : 'justify-start'} group`}>
                        <div className={`max-w-[85%] sm:max-w-[70%] relative ${isMe ? 'items-end' : 'items-start'} flex flex-col`}>
                          <div className={`px-4 py-2.5 text-sm leading-relaxed rounded-2xl ${isMe ? 'bg-primary text-primary-foreground rounded-br-md' : 'bg-muted text-foreground rounded-bl-md'}`}>
                            {msgContent}
                          </div>
                          <div className={`flex items-center gap-1.5 mt-1 px-1 ${isMe ? 'justify-end' : 'justify-start'}`}>
                            <span className="text-[10px] text-muted-foreground/70">
                              {msg.createdAt ? format(msg.createdAt.toDate(), 'HH:mm') : '--:--'}
                            </span>
                            {isMe && (
                              <div className={msg.readBy.length > 1 ? 'text-primary/70' : 'text-muted-foreground/50'}>
                                {msg.readBy.length > 1 ? <CheckCheck className="w-3 h-3" /> : <Check className="w-3 h-3" />}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {typingUsers[currentOtherUser || ''] && (
                    <div className="flex justify-start">
                      <div className="bg-muted rounded-2xl rounded-bl-md px-4 py-3">
                        <div className="flex gap-1">
                          <span className="w-1.5 h-1.5 bg-muted-foreground/60 rounded-full animate-bounce [animation-delay:-0.3s]"></span>
                          <span className="w-1.5 h-1.5 bg-muted-foreground/60 rounded-full animate-bounce [animation-delay:-0.15s]"></span>
                          <span className="w-1.5 h-1.5 bg-muted-foreground/60 rounded-full animate-bounce"></span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </ScrollArea>

              {/* Input Area */}
              <div className="p-3 sm:p-4 border-t border-border bg-background">
                <div className="max-w-4xl mx-auto flex items-center gap-2">
                  <Button variant="ghost" size="icon" className="hidden sm:flex h-10 w-10 text-muted-foreground hover:text-primary rounded-full">
                    <Smile className="w-5 h-5" />
                  </Button>
                  <Button variant="ghost" size="icon" className="hidden sm:flex h-10 w-10 text-muted-foreground hover:text-primary rounded-full">
                    <Paperclip className="w-5 h-5" />
                  </Button>
                  <div className="flex-1 relative">
                    <Input 
                      value={messageInput}
                      onChange={(e) => {
                        setMessageInput(e.target.value);
                        setTyping(e.target.value.length > 0);
                      }}
                      onBlur={() => setTyping(false)}
                      placeholder="Message"
                      className="w-full bg-muted/30 border-transparent rounded-full h-11 px-4 focus-visible:ring-1 focus-visible:ring-primary/30"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey && messageInput.trim()) {
                          e.preventDefault();
                          sendMessage(messageInput);
                          setMessageInput('');
                          setTyping(false);
                        }
                      }}
                    />
                  </div>
                  {messageInput.trim() ? (
                    <Button 
                      className="h-11 w-11 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 shrink-0 p-0"
                      onClick={() => {
                        if (messageInput.trim()) {
                          sendMessage(messageInput);
                          setMessageInput('');
                          setTyping(false);
                        }
                      }}
                    >
                      <Send className="w-5 h-5 ml-0.5" />
                    </Button>
                  ) : (
                    <>
                      <Button variant="ghost" size="icon" className="hidden sm:flex h-10 w-10 text-muted-foreground hover:text-primary rounded-full">
                        <Phone className="w-5 h-5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="hidden sm:flex h-10 w-10 text-muted-foreground hover:text-primary rounded-full">
                        <Video className="w-5 h-5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-10 w-10 text-muted-foreground hover:text-primary rounded-full">
                        <Mic className="w-5 h-5" />
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </>
          ) : (
            /* Standby State */
            <div className="flex-1 flex flex-col items-center justify-center p-8 bg-muted/20">
              <div className="md:hidden absolute top-4 left-4 z-10">
                <Button variant="ghost" size="icon" onClick={() => setIsSidebarOpen(true)} className="rounded-full">
                  <Menu className="w-5 h-5" />
                </Button>
              </div>
              <div className="text-center space-y-4 max-w-sm">
                <div className="w-20 h-20 mx-auto bg-primary/10 rounded-full flex items-center justify-center mb-6">
                  <MessageCircle className="w-10 h-10 text-primary/50" />
                </div>
                <h3 className="text-2xl font-bold text-foreground">Select a Chat</h3>
                <p className="text-sm text-muted-foreground px-4">
                  Choose a conversation from the sidebar or start a new chat to begin messaging
                </p>
                <div className="pt-4">
                  <Button 
                    variant="outline" 
                    className="border-primary text-primary hover:bg-primary hover:text-primary-foreground rounded-full h-11 px-6 transition-all"
                    onClick={() => setIsInviteOpen(true)}
                  >
                    Start New Chat
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Panel - Info Section (Desktop) */}
        <motion.div 
          initial={{ x: 20, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          className="hidden lg:flex w-full max-w-[280px] border-l border-border flex-col h-full bg-muted/30 overflow-y-auto"
        >
          <div className="p-5 h-full flex flex-col">
            <h4 className="text-sm font-semibold text-foreground mb-4 pb-3 border-b border-border">Contact Info</h4>
            
            {activeRoom && otherUserProfile ? (
               <div className="flex-1 flex flex-col h-full">
                  <div className="mb-6 text-center">
                    <div className="w-24 h-24 mx-auto bg-muted rounded-full mb-4 flex items-center justify-center relative overflow-hidden border border-border">
                      <Avatar className="w-full h-full rounded-full">
                        <AvatarImage src={otherUserProfile?.photoURL} />
                        <AvatarFallback className="rounded-full text-xl font-bold">{otherUserProfile?.displayName?.[0]}</AvatarFallback>
                      </Avatar>
                      <div className={`absolute bottom-0 right-0 w-4 h-4 rounded-full border-2 border-background ${onlineUsers[currentOtherUser || ''] ? 'bg-primary' : 'bg-muted'}`}></div>
                    </div>
                    <h3 className="text-base font-semibold mb-1">{otherUserProfile?.displayName}</h3>
                    <p className="text-xs text-muted-foreground">
                      {onlineUsers[currentOtherUser || ''] ? 'Online' : 'Offline'}
                    </p>
                  </div>

                  <div className="space-y-3">
                    <div className="bg-background p-3 rounded-lg border border-border">
                      <p className="text-xs font-medium text-muted-foreground mb-1">About</p>
                      <p className="text-sm text-foreground">{otherUserProfile?.status || 'No status'}</p>
                    </div>

                    <div className="bg-background p-3 rounded-lg border border-border">
                      <p className="text-xs font-medium text-muted-foreground mb-2">Encryption</p>
                      <div className="flex items-center gap-2 text-xs text-primary">
                        <ShieldCheck className="w-4 h-4" />
                        <span>End-to-end encrypted</span>
                      </div>
                    </div>

                    <div className="bg-background p-3 rounded-lg border border-border">
                      <p className="text-xs font-medium text-muted-foreground mb-2">Privacy & Support</p>
                      <div className="space-y-2 text-xs">
                        <button className="block w-full text-left hover:text-primary transition-colors">Block Contact</button>
                        <button className="block w-full text-left hover:text-primary transition-colors">Report User</button>
                        <button className="block w-full text-left hover:text-destructive transition-colors text-destructive">Clear Chat</button>
                      </div>
                    </div>
                  </div>

                  <div className="mt-auto pt-6">
                     <Button variant="outline" className="w-full rounded-full border-destructive/30 text-destructive hover:bg-destructive hover:text-destructive-foreground text-xs h-10">
                        Delete Chat
                     </Button>
                  </div>
               </div>
            ) : (
               <div className="flex-1 flex flex-col items-center justify-center gap-3 text-muted-foreground">
                  <MessageCircle className="w-12 h-12 opacity-20" />
                  <p className="text-xs">Select a chat to view info</p>
               </div>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
      <Toaster theme="dark" position="bottom-right" />
    </div>
  );
}

