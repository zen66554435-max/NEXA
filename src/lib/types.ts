export type Lang = 'ar' | 'en';

export type Profile = {
  id: string;
  username: string;
  display_name: string;
  bio: string | null;
  avatar_url: string | null;
  website: string | null;
  is_verified: boolean;
  role: 'user' | 'moderator' | 'admin';
  follower_count: number;
  following_count: number;
  video_count: number;
  likes_received: number;
  preferred_lang?: Lang;
  created_at: string;
  age_verified_at?: string | null;
  banned?: boolean;
};

export type VideoStatus = 'processing' | 'ready' | 'failed' | 'removed';
export type Visibility = 'public' | 'followers' | 'private';

export type FeedVideo = {
  id: string;
  owner_id: string;
  caption: string;
  hashtags: string[];
  lang: Lang;
  visibility: Visibility;
  status: VideoStatus;
  video_url: string | null;
  poster_url: string | null;
  duration_sec: number | null;
  width: number | null;
  height: number | null;
  size_bytes: number | null;
  views: number;
  likes_count: number;
  comments_count: number;
  shares_count: number;
  saves_count: number;
  created_at: string;
  fail_reason?: string | null;
  removed_reason?: string | null;
  owner: Profile | null;
  liked: boolean;
  saved: boolean;
  is_owner: boolean;
  is_following: boolean;
};

export type CommentT = {
  id: string;
  video_id: string;
  parent_id: string | null;
  body: string;
  likes_count: number;
  reply_count: number;
  removed: boolean;
  created_at: string;
  user: Profile | null;
  liked: boolean;
  replies: CommentT[];
};

export type NotificationT = {
  id: string;
  type: 'like' | 'comment' | 'follow' | 'reply' | 'system';
  read_at: string | null;
  created_at: string;
  actor: Profile | null;
  video: { id: string; caption: string; poster_url: string | null } | null;
  comment_body?: string | null;
};

export type ReportT = {
  id: string;
  target_type: 'video' | 'comment' | 'user';
  target_id: string;
  reason: string;
  details: string | null;
  status: 'open' | 'resolved' | 'dismissed';
  created_at: string;
  resolution: string | null;
  reporter: Profile | null;
  target_video?: {
    id: string;
    caption: string;
    poster_url: string | null;
    status: string;
    owner: Profile | null;
  } | null;
  target_comment?: { id: string; body: string; removed: boolean; owner: Profile | null } | null;
  target_user?: Profile | null;
};

export type CreatorSuggestion = {
  profile: Profile;
  is_following: boolean;
  reason: string;
};
