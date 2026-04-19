import { useState } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Switch } from './ui/switch';
import { SheetContent, SheetHeader, SheetTitle, SheetDescription } from './ui/sheet';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { toast } from 'sonner';
import { User, Shield, Moon, Sun, Camera, Save } from 'lucide-react';
import { auth, db, COLLECTIONS } from '@/lib/firebase';
import { doc, updateDoc } from 'firebase/firestore';

export function ProfileSettings({ profile, onUpdate }: { profile: any, onUpdate: () => void }) {
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [status, setStatus] = useState(profile?.status || '');
  const [isDarkMode, setIsDarkMode] = useState(document.documentElement.classList.contains('dark'));
  const [loading, setLoading] = useState(false);

  const toggleTheme = () => {
    const newMode = !isDarkMode;
    setIsDarkMode(newMode);
    if (newMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  };

  const handleUpdate = async () => {
    if (!auth.currentUser) return;
    setLoading(true);
    try {
      const userRef = doc(db, COLLECTIONS.USERS, auth.currentUser.uid);
      await updateDoc(userRef, {
        displayName,
        status,
        updatedAt: new Date()
      });
      toast.success('System profile synchronized');
      onUpdate();
    } catch (error) {
      toast.error('Synchronization failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SheetContent className="bg-background border-l border-border text-foreground w-full sm:max-w-md rounded-none overflow-y-auto">
      <SheetHeader className="pb-8">
        <SheetTitle className="text-3xl font-black uppercase tracking-tighter italic text-primary">Core Settings</SheetTitle>
        <SheetDescription className="font-mono text-[10px] uppercase">
          Identity management & system parameters
        </SheetDescription>
      </SheetHeader>

      <div className="space-y-10 pb-20">
        <div className="space-y-6">
          <div className="flex flex-col items-center gap-6">
            <div className="relative group">
              <Avatar className="w-24 h-24 rounded-none border-2 border-primary ring-4 ring-primary/10">
                <AvatarImage src={profile?.photoURL} />
                <AvatarFallback className="rounded-none text-2xl font-black bg-zinc-900">{profile?.displayName?.[0]}</AvatarFallback>
              </Avatar>
              <div className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
                <Camera className="w-6 h-6 text-primary" />
              </div>
            </div>
            <div className="text-center">
              <div className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest mb-1">Authenticated Node</div>
              <div className="font-black text-xs uppercase tracking-tight">{profile?.email}</div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Display Alias</Label>
              <Input 
                value={displayName} 
                onChange={(e) => setDisplayName(e.target.value)}
                className="bg-muted/10 border-border rounded-none font-sans font-bold tracking-tight h-12"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Custom Status</Label>
              <Input 
                value={status} 
                onChange={(e) => setStatus(e.target.value)}
                className="bg-muted/10 border-border rounded-none font-mono text-xs uppercase italic h-12"
              />
            </div>
          </div>
        </div>

        <div className="space-y-6 border-t border-border pt-8">
          <div className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Environmental Parameters</div>
          <div className="flex items-center justify-between p-4 bg-muted/10 border border-border">
            <div className="flex items-center gap-3">
              {isDarkMode ? <Moon className="w-5 h-5 text-primary" /> : <Sun className="w-5 h-5 text-primary" />}
              <div>
                <div className="text-xs font-bold uppercase tracking-tight">Dark Protocol</div>
                <div className="text-[10px] font-mono text-muted-foreground uppercase italic px-1">Luminance Suppression</div>
              </div>
            </div>
            <Switch checked={isDarkMode} onCheckedChange={toggleTheme} className="data-[state=checked]:bg-primary" />
          </div>

          <div className="flex items-center justify-between p-4 bg-muted/10 border border-border">
            <div className="flex items-center gap-3">
              <Shield className="w-5 h-5 text-primary" />
              <div>
                <div className="text-xs font-bold uppercase tracking-tight">Strict E2EE</div>
                <div className="text-[10px] font-mono text-muted-foreground uppercase italic px-1">Enforced Handshake</div>
              </div>
            </div>
            <Switch defaultChecked disabled className="data-[state=checked]:bg-primary" />
          </div>
        </div>

        <div className="pt-4">
          <Button 
            disabled={loading}
            onClick={handleUpdate}
            className="w-full h-14 bg-primary text-black hover:bg-primary/90 rounded-none font-black uppercase tracking-tighter flex items-center justify-center gap-2"
          >
            <Save className="w-5 h-5" />
            {loading ? 'SYNCHRONIZING...' : 'COMMIT CHANGES'}
          </Button>
        </div>
      </div>
    </SheetContent>
  );
}
