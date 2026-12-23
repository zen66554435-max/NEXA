import auth from '../server/routes/auth.js';
import blocks from '../server/routes/blocks.js';
import commentLikes from '../server/routes/comment-likes.js';
import comments from '../server/routes/comments.js';
import feed from '../server/routes/feed.js';
import follow from '../server/routes/follow.js';
import like from '../server/routes/like.js';
import messages from '../server/routes/messages.js';
import live from '../server/routes/live.js';
import muxUpload from '../server/routes/mux-upload.js';
import ageCheck from '../server/routes/age-check.js';
import moderation from '../server/routes/moderation.js';
import notifications from '../server/routes/notifications.js';
import profiles from '../server/routes/profiles.js';
import publicApi from '../server/routes/public.js';
import recommendations from '../server/routes/recommendations.js';
import reports from '../server/routes/reports.js';
import save from '../server/routes/save.js';
import search from '../server/routes/search.js';
import share from '../server/routes/share.js';
import upload from '../server/routes/upload.js';
import videos from '../server/routes/videos.js';
import view from '../server/routes/view.js';
import watch from '../server/routes/watch.js';

const routes = {
  'auth': auth,
  'blocks': blocks,
  'comment-likes': commentLikes,
  'comments': comments,
  'feed': feed,
  'follow': follow,
  'like': like,
  'messages': messages,
  'live': live,
  'mux-upload': muxUpload,
  'age-check': ageCheck,
  'moderation': moderation,
  'notifications': notifications,
  'profiles': profiles,
  'public': publicApi,
  'recommendations': recommendations,
  'reports': reports,
  'save': save,
  'search': search,
  'share': share,
  'upload': upload,
  'videos': videos,
  'view': view,
  'watch': watch,
};

export default async function handler(req, res) {
  const raw = req.query?.path;
  const fromParam = Array.isArray(raw) ? raw.join('/') : String(raw || '');
  const pathname = new URL(req.url || '/', 'http://localhost').pathname;
  const route = fromParam || pathname.split('/').filter(Boolean).slice(1)[0] || '';
  const endpoint = routes[route];
  if (!endpoint) {
    return res.status(404).json({ error: 'not_found', message: 'API route not found' });
  }
  return endpoint(req, res);
}
