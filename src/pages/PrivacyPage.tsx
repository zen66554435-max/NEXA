import { Link } from 'react-router-dom';
import { useI18n } from '../lib/i18n';

export default function PrivacyPage() {
  const { lang, dir } = useI18n();
  const ar = lang === 'ar';
  const email = import.meta.env.VITE_NEXA_CONTACT_EMAIL as string | undefined;
  return (
    <main className="mx-auto max-w-3xl px-4 pb-24 pt-8" dir={dir}>
      <Link to="/settings" className="text-xs text-zinc-500 hover:text-white">{ar ? 'العودة إلى الإعدادات' : 'Back to settings'}</Link>
      <h1 className="mt-4 text-3xl font-bold">{ar ? 'سياسة الخصوصية' : 'Privacy Policy'}</h1>
      <p className="mt-2 text-xs text-zinc-500">{ar ? 'آخر تحديث: 23 ديسمبر 2026' : 'Last updated: December 23, 2026'}</p>
      {ar ? (
        <div className="mt-7 space-y-6 text-sm leading-8 text-zinc-300">
          <section><h2 className="text-base font-bold text-white">1. البيانات التي نعالجها</h2><p>قد نعالج البريد الإلكتروني ومعرّف الحساب وبيانات الملف الشخصي والمقاطع التي ترفعها والتعليقات والإعجابات والحفظ والمتابعة والرسائل والبلاغات وسجلات الأمان اللازمة لتشغيل الخدمة وحمايتها.</p></section>
          <section><h2 className="text-base font-bold text-white">2. بيانات المشاهدة والتوصيات</h2><p>تُستخدم إشارات مثل مدة المشاهدة والإكمال والإعادة والتخطي والتفاعل لترتيب المقاطع وتنويع التوصيات. لا تُستخدم هذه الإشارات لإثبات هوية المستخدم.</p></section>
          <section><h2 className="text-base font-bold text-white">3. مزودو الخدمة</h2><p>تستخدم NEXA Supabase للمصادقة وقاعدة البيانات والتخزين. عند تفعيل التكامل، قد تستخدم Mux لمعالجة الفيديو وتقديمه، وLiveKit للبث المباشر والاتصال اللحظي. تُرسل البيانات اللازمة فقط لتقديم الميزة التي تستخدمها.</p></section>
          <section><h2 className="text-base font-bold text-white">4. الرسائل والخصوصية</h2><p>الرسائل الخاصة مخصصة للمشاركين في المحادثة. يستطيع مشرفو المنصة التعامل مع البلاغات وبيانات الحساب، لكن لا ينبغي اعتبار المحادثات الحالية مشفرة من طرف إلى طرف.</p></section>
          <section><h2 className="text-base font-bold text-white">5. التخزين والاحتفاظ</h2><p>تُحفظ البيانات لدى مزودي الخدمة طالما كانت لازمة لتشغيل الحساب والخدمة والسلامة والالتزامات القانونية. لا تحفظ NEXA تاريخ الميلاد الذي تدخله في فحص العمر؛ تحفظ فقط وقت إتمام التحقق.</p></section>
          <section><h2 className="text-base font-bold text-white">6. المسودات المحلية</h2><p>قد تحفظ المنصة محلياً في متصفحك مسودة وصف المقطع واللغة وإعداد الخصوصية لتسهيل العودة إلى الرفع. لا تتضمن هذه المسودة ملف الفيديو نفسه.</p></section>
          <section><h2 className="text-base font-bold text-white">7. التواصل</h2><p>{email ? <>للاستفسارات المتعلقة بالخصوصية: <a className="text-brand-pink underline" href={'mailto:' + email}>{email}</a></> : 'بيانات التواصل الرسمية لمشغّل NEXA لم تُضبط بعد.'}</p></section>
        </div>
      ) : (
        <div className="mt-7 space-y-6 text-sm leading-8 text-zinc-300">
          <section><h2 className="text-base font-bold text-white">1. Data we process</h2><p>We may process your email and account identifier, profile details, uploaded videos, comments, likes, saves, follows, messages, reports, and security records needed to operate and protect the service.</p></section>
          <section><h2 className="text-base font-bold text-white">2. Viewing data and recommendations</h2><p>Signals such as watch time, completion, replay, skip, and interactions are used to rank videos and diversify recommendations. These signals are not used to establish your identity.</p></section>
          <section><h2 className="text-base font-bold text-white">3. Service providers</h2><p>NEXA uses Supabase for authentication, database, and storage. When configured, Mux may process and deliver video, and LiveKit may provide live streaming and real-time communications. Only data needed for the feature you use is sent to those providers.</p></section>
          <section><h2 className="text-base font-bold text-white">4. Messages and privacy</h2><p>Private messages are intended for conversation participants. Platform moderators may handle reports and account information, but the current messaging feature should not be considered end-to-end encrypted.</p></section>
          <section><h2 className="text-base font-bold text-white">5. Storage and retention</h2><p>Data is retained by service providers while needed to operate accounts, the service, safety processes, and legal obligations. NEXA does not store the date of birth entered for the age check; it stores only the verification timestamp.</p></section>
          <section><h2 className="text-base font-bold text-white">6. Local drafts</h2><p>The platform may store a video caption, language, and privacy setting locally in your browser to help you resume an upload. The video file itself is not included in this draft.</p></section>
          <section><h2 className="text-base font-bold text-white">7. Contact</h2><p>{email ? <>For privacy questions: <a className="text-brand-pink underline" href={'mailto:' + email}>{email}</a></> : 'The NEXA operator contact address has not been configured yet.'}</p></section>
        </div>
      )}
    </main>
  );
}
