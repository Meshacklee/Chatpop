import { useState, useEffect } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import { toast } from 'sonner';
import { UserSearch, Users, X } from 'lucide-react';
import { db, COLLECTIONS } from '@/lib/firebase';
import { collection, query, where, getDocs, limit } from 'firebase/firestore';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { ScrollArea } from './ui/scroll-area';

interface UserProfile {
  userId: string;
  displayName: string;
  email?: string;
  photoURL?: string;
  status?: string;
}

export function InviteDialog({ 
  currentUserProfile, 
  onTargetUser 
}: { 
  currentUserProfile: any, 
  onTargetUser: (user: any) => void 
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<UserProfile[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [recentUsers, setRecentUsers] = useState<UserProfile[]>([]);
  const [activeTab, setActiveTab] = useState<'search' | 'recent'>('search');

  // Load recent users from localStorage
  useEffect(() => {
    const recent = localStorage.getItem('recentChats');
    if (recent) {
      try {
        const recentIds = JSON.parse(recent);
        loadRecentUsers(recentIds);
      } catch (e) {
        console.error('Failed to load recent users');
      }
    }
  }, []);

  const loadRecentUsers = async (userIds: string[]) => {
    if (userIds.length === 0) return;
    
    try {
      const q = query(
        collection(db, COLLECTIONS.USERS),
        where('userId', 'in', userIds.slice(0, 10))
      );
      const snap = await getDocs(q);
      const users = snap.docs.map(doc => doc.data() as UserProfile);
      setRecentUsers(users);
    } catch (error) {
      console.error('Failed to load recent users:', error);
    }
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }

    setIsSearching(true);
    try {
      // Search by email
      const emailQuery = query(
        collection(db, COLLECTIONS.USERS),
        where('email', '>=', searchQuery.trim().toLowerCase()),
        where('email', '<=', searchQuery.trim().toLowerCase() + '\uf8ff'),
        limit(10)
      );
      
      const emailSnap = await getDocs(emailQuery);
      let results = emailSnap.docs.map(doc => ({ userId: doc.id, ...doc.data() } as UserProfile));

      // Also search by display name if no email results
      if (results.length === 0 && searchQuery.trim().length > 2) {
        const nameQuery = query(
          collection(db, COLLECTIONS.USERS),
          where('displayName', '>=', searchQuery.trim()),
          where('displayName', '<=', searchQuery.trim() + '\uf8ff'),
          limit(10)
        );
        
        const nameSnap = await getDocs(nameQuery);
        results = nameSnap.docs.map(doc => ({ userId: doc.id, ...doc.data() } as UserProfile));
      }

      // Filter out current user
      results = results.filter(u => u.userId !== currentUserProfile?.userId);
      
      setSearchResults(results);
    } catch (error) {
      toast.error('Search failed. Please try again.');
      console.error('Search error:', error);
    } finally {
      setIsSearching(false);
    }
  };

  const handleStartChat = (user: UserProfile) => {
    // Save to recent chats
    const recent = JSON.parse(localStorage.getItem('recentChats') || '[]');
    const updated = [user.userId, ...recent.filter((id: string) => id !== user.userId)].slice(0, 20);
    localStorage.setItem('recentChats', JSON.stringify(updated));
    
    onTargetUser(user);
    toast.success(`Starting chat with ${user.displayName}`);
  };

  const clearSearch = () => {
    setSearchQuery('');
    setSearchResults([]);
  };

  return (
    <DialogContent className="bg-background border-border text-foreground rounded-2xl max-w-md">
      <DialogHeader>
        <DialogTitle className="font-bold text-xl">Add Friend</DialogTitle>
        <DialogDescription className="text-sm">
          Find friends by email or username and start chatting
        </DialogDescription>
      </DialogHeader>
      
      {/* Tabs */}
      <div className="flex gap-2 mt-4 mb-4">
        <Button
          variant={activeTab === 'search' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setActiveTab('search')}
          className="flex-1 rounded-full"
        >
          <UserSearch className="w-4 h-4 mr-2" />
          Search
        </Button>
        <Button
          variant={activeTab === 'recent' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setActiveTab('recent')}
          className="flex-1 rounded-full"
        >
          <Users className="w-4 h-4 mr-2" />
          Recent
        </Button>
      </div>

      {activeTab === 'search' ? (
        <div className="space-y-4">
          {/* Search Input */}
          <div className="relative">
            <Input 
              placeholder="Enter email or username..." 
              className="pl-10 pr-10 bg-muted/50 border-border rounded-full focus:ring-primary"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            />
            <UserSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            {searchQuery && (
              <button
                onClick={clearSearch}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Search Button */}
          <Button 
            onClick={handleSearch} 
            disabled={isSearching || !searchQuery.trim()}
            className="w-full rounded-full h-11 font-semibold"
          >
            {isSearching ? 'Searching...' : 'Search Users'}
          </Button>

          {/* Search Results */}
          {searchResults.length > 0 && (
            <ScrollArea className="h-[300px]">
              <div className="space-y-2">
                {searchResults.map((user) => (
                  <div
                    key={user.userId}
                    className="flex items-center justify-between p-3 rounded-xl hover:bg-muted/50 transition-colors border border-transparent hover:border-border"
                  >
                    <div className="flex items-center gap-3">
                      <Avatar className="h-10 w-10 rounded-full border">
                        <AvatarImage src={user.photoURL} />
                        <AvatarFallback className="bg-primary/10 text-xs font-bold">
                          {user.displayName?.[0] || 'U'}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-semibold text-sm">{user.displayName}</p>
                        <p className="text-xs text-muted-foreground">{user.email || user.status}</p>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => handleStartChat(user)}
                      className="rounded-full h-9 px-4"
                    >
                      Chat
                    </Button>
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}

          {/* No Results */}
          {searchQuery && searchResults.length === 0 && !isSearching && (
            <div className="text-center py-8 text-muted-foreground">
              <UserSearch className="w-12 h-12 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No users found</p>
              <p className="text-xs mt-1">Try searching with a different email or username</p>
            </div>
          )}
        </div>
      ) : (
        /* Recent Users Tab */
        <div className="space-y-2">
          {recentUsers.length > 0 ? (
            <ScrollArea className="h-[300px]">
              <div className="space-y-2">
                {recentUsers.map((user) => (
                  <div
                    key={user.userId}
                    className="flex items-center justify-between p-3 rounded-xl hover:bg-muted/50 transition-colors border border-transparent hover:border-border"
                  >
                    <div className="flex items-center gap-3">
                      <Avatar className="h-10 w-10 rounded-full border">
                        <AvatarImage src={user.photoURL} />
                        <AvatarFallback className="bg-primary/10 text-xs font-bold">
                          {user.displayName?.[0] || 'U'}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-semibold text-sm">{user.displayName}</p>
                        <p className="text-xs text-muted-foreground">{user.status || 'Click to chat'}</p>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => handleStartChat(user)}
                      className="rounded-full h-9 px-4"
                    >
                      Chat
                    </Button>
                  </div>
                ))}
              </div>
            </ScrollArea>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <Users className="w-12 h-12 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No recent chats</p>
              <p className="text-xs mt-1">Start a conversation to see them here</p>
            </div>
          )}
        </div>
      )}
    </DialogContent>
  );
}
