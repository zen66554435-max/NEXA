import { Link } from 'react-router-dom';
import { useI18n } from '../lib/i18n';

export default function TermsPage() {
  const { lang, dir } = useI18n();
  const ar = lang === 'ar';
  const email = import.meta.env.VITE_NEXA_CONTACT_EMAIL as string | undefined;
  return (
    <main className="mx-auto max-w-3xl px-4 pb-24 pt-8" dir={dir}>
      <Link to="/settings" className="text-xs text-zinc-500 hover:text-white">{ar ? 'العودة إلى الإعدادات' : 'Back to settings'}</Link>
      <h1 className="mt-4 text-3xl font-bold">{ar ? 'شروط الاستخدام' : 'Terms of Service'}</h1>
      <p className="mt-2 text-xs text-zinc-500">{ar ? 'آخر تحديث: 23 ديسمبر 2026' : 'Last updated: December 23, 2026'}</p>
      {ar ? (
        <div className="mt-7 space-y-6 text-sm leading-8 text-zinc-300">
          <section><h2 className="text-base font-bold text-white">1. الأهلية والحساب</h2><p>يجب أن تستوفي الحد الأدنى للعمر المعروض أثناء التحقق، وأن تقدم معلومات صحيحة وتحافظ على سرية بيانات الدخول. لا يجوز إنشاء حساب نيابة عن شخص آخر دون إذنه.</p></section>
          <section><h2 className="text-base font-bold text-white">2. المحتوى والسلوك</h2><p>أنت مسؤول عن المحتوى الذي تنشره. يُمنع نشر المحتوى غير القانوني أو التهديد أو التحرش أو الاحتيال أو انتهاك الخصوصية أو حقوق الملكية الفكرية أو التحايل على أدوات الإشراف.</p></section>
          <section><h2 className="text-base font-bold text-white">3. حقوق المحتوى</h2><p>تحتفظ بملكية المحتوى الذي تنشئه. تمنح NEXA ترخيصاً محدوداً وغير حصري لاستضافة المحتوى وتحويله وعرضه وتوزيعه داخل الخدمة بالقدر اللازم لتشغيل الميزات التي تختار استخدامها.</p></section>
          <section><h2 className="text-base font-bold text-white">4. الإشراف والسلامة</h2><p>يمكن للمستخدمين الإبلاغ عن المحتوى أو حظر الحسابات. يجوز للمنصة تقييد المحتوى أو إزالته أو تعليق الحسابات عند مخالفة هذه الشروط أو تهديد سلامة المجتمع، مع مراعاة القوانين السارية.</p></section>
          <section><h2 className="text-base font-bold text-white">5. التوافر والتغييرات</h2><p>قد تتغير الميزات أو تتوقف مؤقتاً للصيانة أو لأسباب أمنية. لا تضمن NEXA توفر الخدمة دون انقطاع أو خلوها من الأخطاء.</p></section>
          <section><h2 className="text-base font-bold text-white">6. التواصل</h2><p>{email ? <>للاستفسارات المتعلقة بالشروط: <a className="text-brand-pink underline" href={'mailto:' + email}>{email}</a></> : 'بيانات التواصل الرسمية لمشغّل NEXA لم تُضبط بعد.'}</p></section>
        </div>
      ) : (
        <div className="mt-7 space-y-6 text-sm leading-8 text-zinc-300">
          <section><h2 className="text-base font-bold text-white">1. Eligibility and accounts</h2><p>You must meet the minimum age shown during the age check, provide accurate information, and keep your sign-in credentials secure. Do not create an account on behalf of another person without permission.</p></section>
          <section><h2 className="text-base font-bold text-white">2. Content and conduct</h2><p>You are responsible for the content you publish. Do not post illegal content, threats, harassment, fraud, privacy violations, intellectual-property violations, or attempts to evade moderation.</p></section>
          <section><h2 className="text-base font-bold text-white">3. Content rights</h2><p>You retain ownership of content you create. You grant NEXA a limited, non-exclusive license to host, transcode, display, and distribute that content within the service as needed to operate the features you choose to use.</p></section>
          <section><h2 className="text-base font-bold text-white">4. Moderation and safety</h2><p>Users can report content and block accounts. The platform may restrict or remove content, or suspend accounts, for violations of these terms or risks to community safety, subject to applicable law.</p></section>
          <section><h2 className="text-base font-bold text-white">5. Availability and changes</h2><p>Features may change or be temporarily unavailable for maintenance or security reasons. NEXA does not guarantee uninterrupted or error-free service.</p></section>
          <section><h2 className="text-base font-bold text-white">6. Contact</h2><p>{email ? <>For questions about these terms: <a className="text-brand-pink underline" href={'mailto:' + email}>{email}</a></> : 'The NEXA operator contact address has not been configured yet.'}</p></section>
        </div>
      )}
    </main>
  );
}
