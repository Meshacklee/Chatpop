export interface UserProfile {
  userId: string;
  displayName: string;
  photoURL?: string;
  status: string;
  email?: string;
  phoneNumber?: string;
  publicKey: string;
  createdAt: any;
  updatedAt: any;
}

export interface ChatRoom {
  id: string;
  type: 'private' | 'group';
  name?: string;
  members: string[];
  admins: string[];
  lastMessage?: {
    content: string;
    senderId: string;
    createdAt: any;
  };
  groupKey?: string; // Encrypted for members or shared
  createdAt: any;
  updatedAt: any;
}

export interface Message {
  id: string;
  roomId: string;
  senderId: string;
  content: string; // Encrypted
  nonce?: string;
  type: 'text' | 'file' | 'image' | 'video';
  fileMetadata?: {
    name: string;
    url: string;
    size: number;
    mimeType: string;
  };
  readBy: string[];
  createdAt: any;
}

export interface AppSetting {
  userId: string;
  notificationsEnabled: boolean;
  blockedUsers: string[];
}
