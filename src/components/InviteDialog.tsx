import { useState } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import { toast } from 'sonner';
import { Mail, Link as LinkIcon, Users } from 'lucide-react';
import { db, COLLECTIONS } from '@/lib/firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';

export function InviteDialog({ 
  currentUserProfile, 
  onTargetUser 
}: { 
  currentUserProfile: any, 
  onTargetUser: (user: any) => void 
}) {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [inviteLink, setInviteLink] = useState('');

  const handleInvite = async () => {
    if (!email.trim() || !email.includes('@')) {
      toast.error('Invalid transmission endpoint (email)');
      return;
    }
    setLoading(true);
    try {
      const q = query(collection(db, COLLECTIONS.USERS), where('email', '==', email.trim()));
      const snap = await getDocs(q);
      
      if (!snap.empty) {
        const userData = snap.docs[0].data();
        toast.success(`Identity '${userData.displayName}' identified in local network.`);
        onTargetUser(userData);
      } else {
        // Generate a simulated invite link
        const link = `${window.location.origin}/register?invite=${btoa(email)}`;
        setInviteLink(link);
        
        // Auto-send email via server
        const response = await fetch('/api/invite', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: email.trim(),
            inviterName: currentUserProfile?.displayName || 'Unknown Identity',
            inviteLink: link
          })
        });

        const result = await response.json();
        
        if (response.ok) {
          toast.success('Transmission Invitation dispatched automatically.');
        } else if (result.simulated) {
          toast.info('Email service simulated (RESEND_API_KEY missing).');
          console.log('Simulated Email:', result.message);
        } else {
          toast.error('Uplink dispatch failure.');
        }
      }
    } catch (error) {
      toast.error('Fatal synchronization error during invitation');
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(inviteLink);
    toast.success('Invite link copied to clipboard');
  };

  return (
    <DialogContent className="bg-background border-border text-foreground rounded-none">
      <DialogHeader>
        <DialogTitle className="font-black uppercase tracking-tighter text-2xl">Invite Identity</DialogTitle>
        <DialogDescription className="font-mono text-[10px] uppercase">
          Scan network for existing node or generate external handshake link
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-6 pt-6">
        <div className="space-y-2">
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input 
              placeholder="TARGET_EMAIL@DOMAIN.COM" 
              className="pl-10 bg-muted/20 border-border rounded-none focus:ring-primary font-mono text-xs uppercase"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleInvite()}
            />
          </div>
        </div>

        {inviteLink ? (
          <div className="p-4 bg-primary/5 border border-primary/20 space-y-4">
            <div className="text-[10px] font-black uppercase text-primary">Handshake Link Generated</div>
            <div className="flex gap-2">
              <Input 
                readOnly 
                value={inviteLink} 
                className="bg-black/20 border-border rounded-none text-[10px] font-mono"
              />
              <Button size="icon" variant="outline" onClick={copyToClipboard} className="shrink-0 border-primary/50 text-primary hover:bg-primary hover:text-black rounded-none">
                <LinkIcon className="w-4 h-4" />
              </Button>
            </div>
          </div>
        ) : (
          <Button 
            disabled={loading} 
            onClick={handleInvite} 
            className="w-full bg-primary text-black hover:bg-primary/90 rounded-none font-black uppercase tracking-tighter h-12"
          >
            {loading ? 'SCANNING...' : 'INVITE TO NETWORK'}
          </Button>
        )}
      </div>
    </DialogContent>
  );
}
