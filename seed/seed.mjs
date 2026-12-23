import fs from 'fs';
import path from 'path';
import { createClient } from '@supabase/supabase-js';

const BASE = process.env.SEED_BASE || 'https://camskt.vercel.app';
const env = {};
for (const line of fs.readFileSync('/vercel/sandbox/workspace/.env', 'utf8').split('\n')) {
  if (!line.includes('=')) continue;
  const i = line.indexOf('=');
  env[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^["']|["']$/g, '');
}

const supabase = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY);

const USERS = [
  {
    key: 'demo',
    email: 'demo@nexa.app',
    password: 'nexa2026',
    username: 'nexa',
    display_name: 'NEXA Studio',
    bio: 'الحساب الرسمي للتجربة على NEXA — مشرف المحتوى. جرّب الإعجاب والتعليق والرفع والإشراف.\nThe official NEXA demo account with moderator access.',
    lang: 'ar',
    avatar: null,
  },
  {
    key: 'noor',
    email: 'noor@nexa.app',
    password: 'nexa2026',
    username: 'noorcity',
    display_name: 'Nour Haddad | نور حداد',
    bio: 'راقصة ومصوّرة ليلية من بيروت 📍 ألتقط المدين وقتما تضيء.\nNight dancer & visual creator. Neon is my natural habitat.',
    lang: 'ar',
    avatar: 'seed/avatars/a1.jpg',
  },
  {
    key: 'karim',
    email: 'karim@nexa.app',
    password: 'nexa2026',
    username: 'saltandfire',
    display_name: 'Karim Nassar | كريم نصر',
    bio: 'طباخ منزلي، وصفات بسيطة وقهوة كل صباح ☕\nHome cook. Simple recipes, serious coffee.',
    lang: 'ar',
    avatar: 'seed/avatars/a2.jpg',
  },
  {
    key: 'leila',
    email: 'leila@nexa.app',
    password: 'nexa2026',
    username: 'wanderfal',
    display_name: 'Leila Farouk',
    bio: 'Travel filmmaker chasing golden hours 🌍 14 countries, one backpack.\nFilms, not filters.',
    lang: 'en',
    avatar: 'seed/avatars/a3.jpg',
  },
  {
    key: 'omar',
    email: 'omar@nexa.app',
    password: 'nexa2026',
    username: 'streetscene',
    display_name: 'Omar Malik',
    bio: 'Street style & skate culture 🛹 Filmed on a phone, edited on the go.',
    lang: 'en',
    avatar: 'seed/avatars/a4.jpg',
  },
];

const VIDEOS = [
  {
    owner: 'noor',
    file: 'seed/videos/v1.mp4',
    poster: 'seed/posters/p1.jpg',
    lang: 'ar',
    duration: 16.7,
    width: 720,
    height: 1280,
    caption: 'ليلية نيون في وسط المدينة ✨ رقصت حتى نسيت الوقت\n#رقص #نيون #ليل #مدينة #nexa',
  },
  {
    owner: 'noor',
    file: 'seed/videos/v8.mp4',
    poster: 'seed/posters/p8.jpg',
    lang: 'ar',
    duration: 8.3,
    width: 1080,
    height: 1920,
    caption: 'لمسة لون جريئة قبل الخروج 💄 ما رأيكم؟\n#ميكب #جمال #ألوان #nexa',
  },
  {
    owner: 'karim',
    file: 'seed/videos/v2.mp4',
    poster: 'seed/posters/p2.jpg',
    lang: 'ar',
    duration: 14,
    width: 1080,
    height: 1920,
    caption: 'معكرونة بالثوم والزبدة في عشر دقائق 🧄 الوصفة في التعليقات\n#طبخ #وصفة #مطبخ #اكل #nexa',
  },
  {
    owner: 'karim',
    file: 'seed/videos/v6.mp4',
    poster: 'seed/posters/p6.jpg',
    lang: 'ar',
    duration: 9.7,
    width: 360,
    height: 640,
    caption: 'فن رسم اللاتيه في فنجان صغير ☕ كم محاولة احتجت؟\n#قهوة #لاتيه #باريستا #nexa',
  },
  {
    owner: 'leila',
    file: 'seed/videos/v3.mp4',
    poster: 'seed/posters/p3.jpg',
    lang: 'en',
    duration: 11.7,
    width: 720,
    height: 900,
    caption: 'Golden hour on the coast — no filter needed 🌅\n#travel #beach #sunset #goldenhour #nexa',
  },
  {
    owner: 'leila',
    file: 'seed/videos/v7.mp4',
    poster: 'seed/posters/p7.jpg',
    lang: 'en',
    duration: 20.9,
    width: 360,
    height: 640,
    caption: 'Above the clouds at sunrise. Worth the 4am alarm ⛰️\n#hiking #mountains #sunrise #adventure #nexa',
  },
  {
    owner: 'omar',
    file: 'seed/videos/v4.mp4',
    poster: 'seed/posters/p4.jpg',
    lang: 'en',
    duration: 9.3,
    width: 1080,
    height: 1920,
    caption: 'Street style, city lights 🛼 What would you wear?\n#fashion #streetstyle #ootd #nexa',
  },
  {
    owner: 'omar',
    file: 'seed/videos/v5.mp4',
    poster: 'seed/posters/p5.jpg',
    lang: 'en',
    duration: 6.6,
    width: 1080,
    height: 1920,
    caption: 'Late night skate session 🛹 #skateboarding #street #night #nexa',
  },
];

async function call(token, route, options = {}) {
  const res = await fetch(`${BASE}/api${route}`, {
    method: options.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const text = await res.text();
  let payload = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = { raw: text };
  }
  if (!res.ok) {
    throw new Error(`${route} -> ${res.status} ${payload?.message || text}`);
  }
  return payload;
}

async function putSigned(sign, filePath, contentType) {
  const buffer = fs.readFileSync(filePath);
  const { Blob } = await import('buffer');
  const file = new Blob([buffer], { type: contentType });
  if (sign.url) {
    const res = await fetch(sign.url, {
      method: 'PUT',
      headers: { 'Content-Type': contentType, 'Cache-Control': 'max-age=3600' },
      body: buffer,
    });
    if (!res.ok) throw new Error(`storage PUT failed ${res.status}: ${await res.text()}`);
  } else {
    const client = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY);
    const { error } = await client.storage.from('media').uploadToSignedUrl(sign.path, sign.token, file);
    if (error) throw new Error(`signed upload failed: ${error.message}`);
  }
  return buffer.length;
}

async function upload(token, kind, filePath, contentType) {
  const size = fs.statSync(filePath).size;
  const sign = await call(token, '/upload', {
    method: 'POST',
    body: { kind, fileName: path.basename(filePath), contentType, sizeBytes: size },
  });
  await putSigned(sign, filePath, contentType);
  return { path: sign.path, size };
}

async function signIn(user) {
  const { data, error } = await supabase.auth.signInWithPassword({ email: user.email, password: user.password });
  if (error) throw new Error(`sign in ${user.email}: ${error.message}`);
  return data.session.access_token;
}

const tokens = {};

async function ensureProfiles() {
  for (const user of USERS) {
    tokens[user.key] = await signIn(user);
    const me = await call(tokens[user.key], '/auth');
    if (me.profile) {
      console.log(`profile exists: @${me.profile.username}`);
      continue;
    }
    await call(tokens[user.key], '/auth', {
      method: 'POST',
      body: {
        username: user.username,
        display_name: user.display_name,
        bio: user.bio,
        preferred_lang: user.lang,
      },
    });
    console.log(`profile created: @${user.username}`);
  }
}

async function ensureAvatars() {
  for (const user of USERS) {
    if (!user.avatar) continue;
    const me = await call(tokens[user.key], '/auth');
    if (me.profile?.avatar_url) continue;
    const { path: storagePath } = await upload(tokens[user.key], 'image', user.avatar, 'image/jpeg');
    const url = `${env.VITE_SUPABASE_URL}/storage/v1/object/public/media/${storagePath}`;
    await call(tokens[user.key], '/profiles', { method: 'PATCH', body: { avatar_url: url } });
    console.log(`avatar set for @${user.username}`);
  }
}

async function ensureVideos() {
  for (const video of VIDEOS) {
    const token = tokens[video.owner];
    const mine = await call(token, '/videos?mine=1');
    if (mine.items.length >= VIDEOS.filter((v) => v.owner === video.owner).length) continue;
    const videoUp = await upload(token, 'video', video.file, 'video/mp4');
    const posterUp = await upload(token, 'image', video.poster, 'image/jpeg');
    const created = await call(token, '/videos', {
      method: 'POST',
      body: {
        storage_path: videoUp.path,
        poster_path: posterUp.path,
        caption: video.caption,
        lang: video.lang,
        visibility: 'public',
        duration_sec: video.duration,
        width: video.width,
        height: video.height,
        size_bytes: videoUp.size,
      },
    });
    console.log(
      `video published for ${video.owner}: ${created.processing.status} (${created.video.caption.slice(0, 24)}…)`,
    );
  }
}

async function ensureEngagement() {
  const demo = tokens.demo;
  const noorProfile = await call(demo, '/profiles?username=noorcity');
  if (noorProfile.is_following) {
    console.log('engagement already seeded');
    return;
  }

  const feed = await call(demo, '/feed?mode=foryou&limit=20&lang=all');
  const items = feed.items;
  if (!items.length) throw new Error('no videos to engage with');

  for (const user of USERS.filter((u) => u.key !== 'demo')) {
    await call(demo, '/follow', { method: 'POST', body: { userId: (await call(demo, `/profiles?username=${user.username}`)).profile.id } });
    await call(tokens[user.key], '/follow', {
      method: 'POST',
      body: { userId: (await call(demo, '/auth')).user.id },
    });
  }

  const byOwner = {};
  for (const v of items) byOwner[v.owner_id] = [...(byOwner[v.owner_id] || []), v];

  // Creators follow each other.
  const creatorIds = {};
  for (const user of USERS.filter((u) => u.key !== 'demo')) {
    creatorIds[user.key] = (await call(tokens[user.key], '/auth')).user.id;
  }
  for (const a of Object.keys(creatorIds)) {
    for (const b of Object.keys(creatorIds)) {
      if (a === b) continue;
      await call(tokens[a], '/follow', { method: 'POST', body: { userId: creatorIds[b] } });
    }
  }

  // Likes, saves and shares from every account.
  for (const v of items) {
    await call(demo, '/like', { method: 'POST', body: { videoId: v.id } });
    await call(demo, '/save', { method: 'POST', body: { videoId: v.id } });
    if (Math.random() > 0.4) await call(demo, '/share', { method: 'POST', body: { videoId: v.id } });
    for (const user of USERS.filter((u) => u.key !== 'demo' && u.key !== v.owner_id)) {
      if (Math.random() > 0.35) {
        await call(tokens[user.key], '/like', { method: 'POST', body: { videoId: v.id } });
      }
    }
  }

  // Real comment threads with replies.
  const threads = [
    {
      video: items.find((v) => v.owner?.username === 'noorcity'),
      author: 'demo',
      body: 'الإضاءة هنا خرافية 🔥 كيف صوّرتِ اللقطة؟',
      replyBy: 'noor',
      reply: 'شكرًا! مصباح نيون واحد وخدعة بطيئة للشتر 🙌',
    },
    {
      video: items.find((v) => v.owner?.username === 'saltandfire'),
      author: 'demo',
      body: 'جربتها اليوم، طلعت ألذ من المطعم 👌',
      replyBy: 'karim',
      reply: 'هذا كل المطلوب! جربها مع الليمون أيضًا 🍋',
    },
    {
      video: items.find((v) => v.owner?.username === 'wanderfal'),
      author: 'omar',
      body: 'Which coast is this? Adding it to my list 🌅',
      replyBy: 'leila',
      reply: 'Atlantic side of Morocco — sunset around 7:40pm in summer!',
    },
    {
      video: items.find((v) => v.owner?.username === 'streetscene'),
      author: 'leila',
      body: 'The framing on this is so clean. Phone or gimbal?',
      replyBy: 'omar',
      reply: 'Just the phone and a lot of walking 😅',
    },
  ];

  for (const thread of threads) {
    if (!thread.video) continue;
    const created = await call(tokens[thread.author], '/comments', {
      method: 'POST',
      body: { videoId: thread.video.id, body: thread.body },
    });
    await call(tokens[thread.replyBy], '/comments', {
      method: 'POST',
      body: { videoId: thread.video.id, body: thread.reply, parentId: created.comment.id },
    });
  }

  // A couple of extra comments from the community.
  const extra = [
    ['noor', items.find((v) => v.owner?.username === 'wanderfal'), 'هذا المكان أحلى شيء شاهدته اليوم 😍'],
    ['karim', items.find((v) => v.owner?.username === 'streetscene'), 'ممتاز! الصوت يناسب اللقطة تمامًا 🎬'],
    ['leila', items.find((v) => v.owner?.username === 'noorcity'), 'The colours in this are unreal 🌈'],
  ];
  for (const [author, video, body] of extra) {
    if (video) await call(tokens[author], '/comments', { method: 'POST', body: { videoId: video.id, body } });
  }

  console.log('engagement seeded');
}

async function main() {
  await ensureProfiles();
  await ensureAvatars();
  await ensureVideos();
  await ensureEngagement();
  const stats = await call(null, '/public');
  console.log('public stats:', JSON.stringify(stats.stats));
}

main().catch((err) => {
  console.error('SEED FAILED:', err.message);
  process.exit(1);
});
