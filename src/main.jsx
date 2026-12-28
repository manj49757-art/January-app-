import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createClient } from '@supabase/supabase-js';
import { Mic, Phone, Paperclip, Send, ShieldCheck, MessageCircle, CircleUserRound, LogOut, PhoneOff } from 'lucide-react';
import './style.css';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

function App() {
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMode, setAuthMode] = useState('login');
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState([]);
  const [recording, setRecording] = useState(false);
  const [status, setStatus] = useState('جاهز');
  const [callState, setCallState] = useState('idle');
  const [file, setFile] = useState(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const streamRef = useRef(null);
  const audioRef = useRef(null);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => listener.subscription.unsubscribe();
  }, []);

  async function authenticate(e) {
    e.preventDefault();
    if (!supabase) return setStatus('يلزم إعداد اتصال قاعدة البيانات أولاً.');
    setStatus('جارٍ الاتصال...');
    const result = authMode === 'signup'
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password });
    setStatus(result.error ? result.error.message : 'تم إرسال/إتمام طلب الدخول. تحقق من بريدك إن طُلب ذلك.');
  }

  async function logout() {
    await supabase?.auth.signOut();
    setSession(null);
  }

  async function startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];
      recorder.ondataavailable = (event) => { if (event.data.size) chunksRef.current.push(event.data); };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const url = URL.createObjectURL(blob);
        setMessages(old => [...old, { kind: 'audio', url, name: 'رسالة صوتية', time: new Date().toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' }) }]);
        stream.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      };
      recorder.start();
      setRecording(true);
      setStatus('يتم التسجيل... اضغط الإيقاف عند الانتهاء.');
    } catch (err) {
      setStatus('تعذر استخدام الميكروفون. افتح التطبيق عبر HTTPS واسمح بصلاحية الميكروفون.');
    }
  }

  function stopRecording() {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
    setRecording(false);
  }

  function sendText(e) {
    e.preventDefault();
    if (!message.trim() && !file) return;
    if (file) setMessages(old => [...old, { kind: 'file', name: file.name, url: URL.createObjectURL(file), time: new Date().toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' }) }]);
    if (message.trim()) setMessages(old => [...old, { kind: 'text', text: message.trim(), time: new Date().toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' }) }]);
    setMessage('');
    setFile(null);
  }

  async function beginCall() {
    if (!navigator.mediaDevices?.getUserMedia) return setStatus('المتصفح لا يدعم المكالمات الصوتية.');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach(track => track.stop());
      setCallState('preview');
      setStatus('تم اختبار إذن الميكروفون. ربط المكالمة بين مستخدمين يحتاج إعداد خادم الإشارات.');
    } catch {
      setStatus('لم تمنح إذن الميكروفون. اسمح به من إعدادات الموقع.');
    }
  }

  return <main className="shell">
    <header className="topbar">
      <div className="brand"><div className="logo">J</div><div><h1>JANUARY</h1><span>تواصل بخصوصية</span></div></div>
      <div className="secure"><ShieldCheck size={17}/> اتصال آمن</div>
    </header>

    {!session ? <section className="auth panel">
      <div className="hero-icon"><MessageCircle size={30}/></div>
      <h2>{authMode === 'login' ? 'مرحباً بعودتك' : 'إنشاء حساب جديد'}</h2>
      <p>مساحة بسيطة للمحادثات والرسائل الصوتية.</p>
      <form onSubmit={authenticate}>
        <label>البريد الإلكتروني<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="name@example.com"/></label>
        <label>كلمة المرور<input type="password" value={password} onChange={e=>setPassword(e.target.value)} minLength="6" required placeholder="••••••••"/></label>
        <button className="primary" type="submit">{authMode === 'login' ? 'تسجيل الدخول' : 'إنشاء الحساب'}</button>
      </form>
      <button className="link" onClick={()=>setAuthMode(authMode === 'login' ? 'signup' : 'login')}>{authMode === 'login' ? 'ليس لديك حساب؟ أنشئ حساباً' : 'لديك حساب؟ سجل الدخول'}</button>
      {!supabase && <div className="notice">نسخة تأسيسية: لم يتم ربط قاعدة البيانات بعد.</div>}
      <small>{status}</small>
    </section> : <section className="chat panel">
      <div className="chat-head"><div className="avatar"><CircleUserRound/></div><div className="contact"><b>محادثاتي</b><span>ابدأ محادثة تجريبية على هذا الجهاز</span></div><button className="icon-btn" onClick={logout} title="تسجيل الخروج"><LogOut size={18}/></button></div>
      <div className="privacy-note"><ShieldCheck size={16}/> الرسائل المعروضة هنا محلية على هذا الجهاز وليست مرسلة لمستخدم آخر بعد.</div>
      <div className="messages">{messages.length === 0 ? <div className="empty">لا توجد رسائل بعد<br/><span>أرسل رسالة أو سجّل مقطعاً صوتياً للتجربة.</span></div> : messages.map((m,i)=><div className="bubble" key={i}>{m.kind === 'text' ? m.text : m.kind === 'audio' ? <><b>🎙 {m.name}</b><audio controls src={m.url}/></> : <a href={m.url} download={m.name}>📎 {m.name}</a>}<time>{m.time}</time></div>)}</div>
      {file && <div className="file-chip">📎 {file.name} <button onClick={()=>setFile(null)}>×</button></div>}
      <form className="composer" onSubmit={sendText}>
        <label className="icon-btn attach"><Paperclip size={19}/><input type="file" onChange={e=>setFile(e.target.files?.[0] || null)}/></label>
        <input value={message} onChange={e=>setMessage(e.target.value)} placeholder="اكتب رسالة..."/>
        <button className="send" type="submit"><Send size={18}/></button>
      </form>
      <div className="actions">
        <button className={recording ? 'record active' : 'record'} onClick={recording ? stopRecording : startRecording}><Mic size={18}/>{recording ? 'إيقاف التسجيل' : 'رسالة صوتية'}</button>
        <button className="call" onClick={beginCall}><Phone size={18}/> اختبار إذن المكالمة</button>
      </div>
      {callState === 'preview' && <div className="call-note"><PhoneOff size={16}/> تم اختبار الميكروفون فقط؛ المكالمة الحقيقية لم تُفعّل بعد.</div>}
      <small className="status">{status}</small>
    </section>}
    <footer>JANUARY · الخصوصية أولاً</footer>
  </main>;
}

createRoot(document.getElementById('root')).render(<App/>);