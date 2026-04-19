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
  ShieldAlert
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
    <div className="p-6 pb-2">
      <h2 className="text-2xl font-black tracking-tighter uppercase text-primary italic mb-8">
        ChatPoP
      </h2>
      
      <div className="space-y-6">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground/60">Secure Channels</span>
            <Dialog open={isInviteOpen} onOpenChange={setIsInviteOpen}>
              <DialogTrigger 
                render={(props) => (
                  <Button {...props} variant="ghost" size="icon" className="h-6 w-6 text-primary hover:bg-primary/10 rounded-none">
                    <Plus className="w-4 h-4" />
                  </Button>
                )}
              />
              <InviteDialog currentUserProfile={currentUserProfile} onTargetUser={startPrivateChat} />
            </Dialog>
          </div>
        </div>
      </div>
    </div>

    <ScrollArea className="flex-1 mt-4 px-4 overflow-x-hidden">
      <div className="space-y-1">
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
              className={`flex items-center gap-3 py-3 px-2 cursor-pointer transition-all border-b border-transparent ${isActive ? 'border-primary' : 'hover:border-border/60'} group`}
            >
              <div className="relative">
                <div className={`w-8 h-8 bg-muted flex items-center justify-center font-black rounded-none border ${isActive ? 'border-primary' : 'border-border'}`}>
                  {room.name ? room.name[0] : (otherProfile?.displayName?.[0] || 'C')}
                </div>
                {room.type === 'private' && onlineUsers[otherUid || ''] && (
                  <div className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-primary shadow-[0_0_8px_rgba(0,255,65,0.4)]"></div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className={`font-bold text-xs truncate uppercase tracking-tight ${isActive ? 'text-primary' : 'text-foreground/80'}`}>
                  {room.type === 'private' ? (otherProfile?.displayName || 'Unknown Identity') : room.name || 'Group Chat'}
                </p>
                <p className="text-[10px] truncate uppercase font-mono text-muted-foreground/60 mt-0.5">
                  {room.lastMessage ? room.lastMessage.content : 'Handshake Pending'}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </ScrollArea>

    <div className="p-4 border-t border-border mt-auto">
       <div className="flex items-center gap-3">
          <Avatar className="h-8 w-8 rounded-none border border-border">
            <AvatarImage src={currentUserProfile?.photoURL} />
            <AvatarFallback className="rounded-none bg-muted text-xs">{currentUserProfile?.displayName?.[0]}</AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-black truncate uppercase tracking-tight">{currentUserProfile?.displayName}</p>
            <p className="text-[10px] font-mono text-muted-foreground truncate uppercase">{currentUserProfile?.status}</p>
          </div>
          <Sheet>
            <SheetTrigger 
              render={(props) => (
                <Button {...props} variant="ghost" size="icon" className="text-muted-foreground hover:text-primary">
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
      <div className="h-screen w-full flex items-center justify-center bg-background p-4 font-sans">
        <Card className="max-w-md w-full p-10 bg-card border-border text-foreground space-y-10 rounded-none border-2 shadow-2xl">
          <div className="text-center space-y-4">
            <h1 className="text-5xl font-black tracking-tighter uppercase italic text-primary">ChatPoP</h1>
            <p className="text-muted-foreground font-mono text-xs uppercase tracking-widest">Zero-Trust Secured Messaging</p>
          </div>
          <div className="space-y-6">
            <Button onClick={handleLogin} className="w-full bg-primary text-primary-foreground hover:bg-primary/90 rounded-none h-14 text-lg font-black uppercase tracking-tighter">
              Verify Identity
            </Button>
            <div className="flex justify-center gap-8 pt-4">
              <div className="flex flex-col items-center gap-2">
                <ShieldCheck className="w-6 h-6 text-primary" />
                <span className="text-[8px] font-mono uppercase text-muted-foreground">E2EE</span>
              </div>
              <div className="flex flex-col items-center gap-2">
                <Lock className="w-6 h-6 text-primary" />
                <span className="text-[8px] font-mono uppercase text-muted-foreground">Privacy</span>
              </div>
              <div className="flex flex-col items-center gap-2">
                <Users className="w-6 h-6 text-primary" />
                <span className="text-[8px] font-mono uppercase text-muted-foreground">Public</span>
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
              <div className="h-20 flex items-center justify-between px-4 sm:px-8 border-b border-border bg-background z-10 shrink-0">
                <div className="flex items-center gap-3 sm:gap-6">
                  <Button variant="ghost" size="icon" className="md:hidden text-muted-foreground" onClick={() => setIsSidebarOpen(true)}>
                    <Menu className="w-5 h-5" />
                  </Button>
                  <div>
                    <h3 className="text-xl sm:text-2xl font-black uppercase italic tracking-tighter flex items-center gap-3">
                      {otherUserProfile?.displayName || ' Handshake Pending'}
                    </h3>
                    <div className="flex items-center gap-4 mt-1">
                      <div className="text-[9px] font-mono uppercase tracking-[0.1em] text-muted-foreground flex items-center gap-1.5 whitespace-nowrap">
                         <span className={`w-1.5 h-1.5 rounded-full ${onlineUsers[currentOtherUser || ''] ? 'bg-primary shadow-[0_0_8px_rgba(0,186,48,0.5)]' : 'bg-muted'}`}></span>
                         SESSION: {onlineUsers[currentOtherUser || ''] ? 'ACTIVE' : 'IDLE'}
                      </div>
                      <div className="hidden xs:flex items-center gap-1 bg-primary/5 px-1.5 border border-primary/20 text-primary text-[8px] font-mono uppercase tracking-widest">
                         <ShieldCheck className="w-2.5 h-2.5" /> SECURE_HANDSHAKE
                      </div>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 sm:gap-4">
                  <div className="hidden lg:block px-3 py-1.5 bg-primary/10 border border-primary/30 text-primary font-mono text-[10px] uppercase tracking-widest">
                    AES-256_VERIFIED
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger 
                      render={(props) => (
                        <Button {...props} variant="ghost" size="icon" className="text-muted-foreground hover:text-primary">
                          <MoreVertical className="w-5 h-5" />
                        </Button>
                      )}
                    />
                    <DropdownMenuContent className="bg-background border-border text-foreground rounded-none">
                       <DropdownMenuItem className="hover:bg-muted font-mono text-[10px] uppercase p-3 cursor-pointer">Export Logs</DropdownMenuItem>
                       <DropdownMenuItem className="hover:bg-muted font-mono text-[10px] uppercase p-3 cursor-pointer text-destructive">Terminate Handshake</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>

              {/* Messages Area */}
              <ScrollArea className="flex-1 p-4 sm:p-8">
                <div className="space-y-10 max-w-4xl mx-auto min-h-full">
                  {messages.map((msg, idx) => {
                    const isMe = msg.senderId === user.uid;
                    const otherUid = activeRoom.members.find(id => id !== user.uid);
                    const otherProfile = otherUserProfiles[otherUid || ''];
                    const msgContent = decryptMessage(msg, otherProfile?.publicKey);

                    return (
                      <div key={`msg-${msg.id || idx}`} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[85%] sm:max-w-[80%] group relative ${isMe ? 'items-end' : 'items-start'} flex flex-col`}>
                          <div className={`px-4 sm:px-5 py-3 text-sm font-sans tracking-tight leading-relaxed ${isMe ? 'bg-muted/40 border-r-2 border-primary/40 text-foreground' : 'bg-muted border-l-2 border-primary text-foreground'}`}>
                            {msgContent}
                          </div>
                          <div className="flex items-center gap-2 mt-2 px-1">
                            <span className="text-[8px] font-mono uppercase text-muted-foreground/60 tracking-wider">
                              {msg.createdAt ? format(msg.createdAt.toDate(), 'HH:mm:ss') : '--:--:--'}
                            </span>
                            {isMe && (
                              <div className="text-primary/60">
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
                      <div className="text-primary font-mono text-[8px] uppercase tracking-[0.2em] italic animate-pulse">
                        Identity '{otherUserProfile?.displayName}' is transmitting data...
                      </div>
                    </div>
                  )}
                </div>
              </ScrollArea>

              {/* Input Area */}
              <div className="p-4 sm:p-8 border-t border-border bg-background">
                <div className="max-w-4xl mx-auto flex items-stretch gap-2 sm:gap-4">
                  <Input 
                    value={messageInput}
                    onChange={(e) => {
                      setMessageInput(e.target.value);
                      setTyping(e.target.value.length > 0);
                    }}
                    onBlur={() => setTyping(false)}
                    placeholder="ENTER_TRANSMISSION..."
                    className="flex-1 bg-muted/20 border-border rounded-none h-12 sm:h-14 font-mono text-xs uppercase tracking-widest focus-visible:ring-primary px-4 sm:px-6"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && messageInput.trim()) {
                        sendMessage(messageInput);
                        setMessageInput('');
                        setTyping(false);
                      }
                    }}
                  />
                  <Button 
                    className="h-12 sm:h-14 px-4 sm:px-8 bg-primary text-primary-foreground hover:bg-primary/90 rounded-none font-black uppercase tracking-tighter italic shrink-0"
                    onClick={() => {
                      if (messageInput.trim()) {
                        sendMessage(messageInput);
                        setMessageInput('');
                        setTyping(false);
                      }
                    }}
                  >
                    SEND
                  </Button>
                </div>
              </div>
            </>
          ) : (
            /* Standby State */
            <div className="flex-1 flex flex-col items-center justify-center p-8">
              <div className="md:hidden absolute top-6 left-6">
                <Button variant="ghost" size="icon" onClick={() => setIsSidebarOpen(true)}>
                  <Menu className="w-6 h-6 text-primary" />
                </Button>
              </div>
              <div className="w-24 h-24 sm:w-32 sm:h-32 border-2 border-border border-dashed flex items-center justify-center mb-8 rotate-3 transition-transform hover:rotate-0">
                <ShieldAlert className="w-10 h-10 sm:w-12 sm:h-12 text-muted-foreground/40" />
              </div>
              <div className="text-center space-y-4 max-w-sm">
                <h3 className="text-4xl sm:text-5xl font-black uppercase italic tracking-tighter text-foreground opacity-20">STANDBY_</h3>
                <p className="text-[10px] uppercase font-mono tracking-widest text-muted-foreground leading-loose px-4">
                  End-to-end encrypted session waiting for handshake. No active channel detected in the current environment.
                </p>
                <div className="pt-8">
                  <Button 
                    variant="outline" 
                    className="border-primary border-2 text-primary font-black uppercase tracking-widest rounded-none h-12 px-8 hover:bg-primary hover:text-black transition-all"
                    onClick={() => setIsInviteOpen(true)}
                  >
                    LINK IDENTITY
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
          className="hidden lg:flex w-full max-w-[280px] border-l border-border flex-col h-full bg-background overflow-y-auto"
        >
          <div className="p-6 h-full flex flex-col">
            <div className="text-[9px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 mb-8 border-b border-border pb-2">Node Information</div>
            
            {activeRoom && otherUserProfile ? (
               <div className="flex-1 flex flex-col h-full">
                  <div className="mb-10 text-center">
                    <div className="w-20 h-20 mx-auto bg-muted border border-border mb-6 flex items-center justify-center relative overflow-hidden">
                      <Avatar className="w-full h-full rounded-none">
                        <AvatarImage src={otherUserProfile?.photoURL} />
                        <AvatarFallback className="rounded-none text-2xl font-black">{otherUserProfile?.displayName?.[0]}</AvatarFallback>
                      </Avatar>
                      <div className={`absolute bottom-0 right-0 w-4 h-4 rounded-none border-2 border-background ${onlineUsers[currentOtherUser || ''] ? 'bg-primary shadow-[0_0_8px_rgba(0,186,48,0.5)]' : 'bg-muted'}`}></div>
                    </div>
                    <h3 className="text-lg font-black uppercase tracking-tighter mb-1">{otherUserProfile?.displayName}</h3>
                    <div className="text-[8px] font-mono text-muted-foreground uppercase tracking-[0.15em] italic">
                      "{otherUserProfile?.status || 'Active Node'}"
                    </div>
                  </div>

                  <div className="space-y-6">
                    <div className="bg-muted/30 p-4 border border-border/50">
                      <div className="text-[8px] font-black uppercase tracking-widest text-muted-foreground mb-3">Public Encryption Key</div>
                      <div className="font-mono text-[9px] text-primary/80 break-all leading-snug uppercase">
                        {otherUserProfile?.publicKey?.substring(0, 100)}...
                      </div>
                    </div>

                    <div className="bg-muted/30 p-4 border border-border/50">
                      <div className="text-[8px] font-black uppercase tracking-widest text-muted-foreground mb-4">Transmission Stats</div>
                      <div className="space-y-3 font-mono text-[9px] uppercase">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Encryption</span>
                          <span className="text-foreground">X25519_POLY1305</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Session</span>
                          <span className={`${onlineUsers[currentOtherUser || ''] ? 'text-primary font-bold' : 'text-zinc-500'}`}>
                            {onlineUsers[currentOtherUser || ''] ? 'ESTABLISHED' : 'STANDBY'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-auto pt-8">
                     <Button variant="outline" className="w-full rounded-none border-destructive/30 text-destructive/70 hover:bg-destructive hover:text-destructive-foreground font-black uppercase tracking-widest text-[9px] h-10">
                        Sanitize Channel
                     </Button>
                  </div>
               </div>
            ) : (
               <div className="flex-1 flex flex-col items-center justify-center gap-4 opacity-10">
                  <ShieldCheck className="w-16 h-16" />
                  <div className="text-[8px] font-mono uppercase tracking-[0.4em]">Awaiting Uplink...</div>
               </div>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
      <Toaster theme="dark" position="bottom-right" />
    </div>
  );
}

