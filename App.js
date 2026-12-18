import { useEffect, useRef, useState } from 'react';
import { Animated, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from './api';
import More from './More';
import Onboarding from './Onboarding';
import Home from './Home';

const CATS = ['Housing', 'Groceries', 'Transport', 'Bills', 'Subscriptions', 'Shopping', 'Fun', 'Health', 'Other'];
const rs = n => '₹' + Math.round(n).toLocaleString('en-IN');
const empty = { name: '', income: 0, budget: 0, expenses: [], chat: [] };

function Nemo({ mood }) {
  const y = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const speed = mood === 'thinking' ? 300 : 1200;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(y, { toValue: -8, duration: speed, useNativeDriver: true }),
      Animated.timing(y, { toValue: 0, duration: speed, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [mood]);
  const face = { happy: '◕ ‿ ◕', worried: '◕ ︵ ◕', thinking: '◔ _ ◔' }[mood];
  return (
    <Animated.View style={[s.nemo, mood === 'worried' && { backgroundColor: '#FFC98B' }, { transform: [{ translateY: y }] }]}>
      <Text style={s.face}>{face}</Text>
    </Animated.View>
  );
}

const Button = ({ label, onPress }) => (
  <Pressable onPress={onPress} style={({ pressed }) => [s.btn, pressed && { opacity: 0.7 }]}>
    <Text style={s.btnText}>{label}</Text>
  </Pressable>
);
const Field = p => <TextInput placeholderTextColor="#7A8C99" style={s.input} {...p} />;

export default function App() {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('Home');
  const [form, setForm] = useState({});
  const [cat, setCat] = useState(CATS[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [token, setToken] = useState(null);
  useEffect(() => { AsyncStorage.getItem('token').then(t => setToken(t || '')).catch(() => setToken('')); }, []);
  const logout = () => { AsyncStorage.removeItem('token'); setToken(''); setData(null); setTab('Home'); setForm({}); };
  useEffect(() => {
    if (token) api('/load', {}, token).then(o => setData(o.data || empty))
      .catch(e => e.message === 'Please log in' ? logout() : setError('Cannot reach the server. Restart the app to retry.'));
  }, [token]);
  useEffect(() => {
    if (data && token) api('/save', { data }, token).catch(() => setError('Changes not saved. Check the server.'));
  }, [data]);
  const auth = async path => {
    try {
      const o = await api(path, { email: form.email?.trim().toLowerCase(), password: form.password });
      await AsyncStorage.setItem('token', o.token); setError(''); setForm({}); setToken(o.token);
    } catch (e) { setError(e.message); }
  };
  const speak = async () => {
    try {
      const o = await api('/profile', { text: form.intro }, token);
      setForm(f => ({ ...f, name: o.name || '', income: String(o.income || ''), budget: String(o.budget || '') })); setError('');
    } catch { setError('Could not read that. Fill the fields yourself.'); }
  };
  if (token === null) return null;
  if (!token) return (
    <SafeAreaProvider><SafeAreaView style={s.screen}><View style={s.body}>
      <Nemo mood="happy" />
      <Text style={s.title}>Nemo</Text>
      <Field placeholder="Email" autoCapitalize="none" keyboardType="email-address" onChangeText={v => setForm(f => ({ ...f, email: v }))} />
      <Field placeholder="Password" secureTextEntry onChangeText={v => setForm(f => ({ ...f, password: v }))} />
      <Button label="Log in" onPress={() => auth('/login')} />
      <Button label="Create account" onPress={() => auth('/signup')} />
      {!!error && <Text style={s.del}>{error}</Text>}
    </View></SafeAreaView></SafeAreaProvider>
  );
  if (!data) return <View style={s.screen}><Text style={[s.text, { margin: 40 }]}>{error || 'Loading…'}</Text></View>;

  const set = k => v => setForm(f => ({ ...f, [k]: v }));
  const spent = data.expenses.reduce((a, e) => a + e.amount, 0);
  const left = data.income - spent;
  const over = data.budget > 0 && spent > data.budget;
  const mood = busy ? 'thinking' : over || left < 0 ? 'worried' : 'happy';

  const start = () => {
    const income = Number(form.income), budget = Number(form.budget);
    if (!form.name?.trim() || !(income > 0) || !(budget > 0)) return setError('Enter your name, income and budget.');
    setError(''); setForm({});
    setData({ ...empty, name: form.name.trim(), income, budget });
  };
  const addExpense = () => {
    const amount = Number(form.amount);
    if (!(amount > 0)) return setError('Enter an amount above 0.');
    setError(''); setForm({});
    setData(d => ({ ...d, expenses: [{ id: Date.now(), amount, cat, note: form.note || cat, date: new Date().toISOString().slice(0, 10) }, ...d.expenses] }));
  };
  const ask = async () => {
    const text = form.msg?.trim();
    if (!text || busy) return;
    const chat = [...data.chat, { role: 'user', text }];
    setData(d => ({ ...d, chat })); setForm({}); setBusy(true); setError('');
    try {
      const out = await api('/chat', {
        chat: chat.slice(-10),
        profile: { name: data.name, monthlyIncome: data.income, budget: data.budget, expenses: data.expenses, today: new Date().toISOString().slice(0, 10), answers: data.answers, categoryBudgets: data.catBudgets, goal: data.goal },
      }, token);
      setData(d => ({ ...d, chat: [...d.chat, { role: 'model', text: out.reply }] }));
    } catch {
      setError('Nemo could not reply. Check that the server is running.');
    }
    setBusy(false);
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.screen}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
            {!data.name || data.editing ? (
              <Onboarding {...{ data, setData, token, s, Field, Button, Nemo }} cats={CATS} />
            ) : tab === 'Home' ? (
              <><Nemo mood={mood} /><Home {...{ data, setData, s, Field, Button }} cats={CATS} ask={() => setTab('Nemo')} /></>
            ) : tab === 'More' ? (
              <More {...{ data, setData, token, logout, s, Field, Button }} cats={CATS} />
            ) : (
              <>
                <Button label="New chat" onPress={() => !busy && data.chat.length && setData(d => ({ ...d, chat: [], history: [{ id: Date.now(), msgs: d.chat }, ...(d.history || [])] }))} />
                {(data.history || []).map(h => <View key={h.id} style={s.item}>
                  <Text style={[s.text, { flex: 1 }]} numberOfLines={1} onPress={() => !busy && setData(d => ({ ...d, chat: h.msgs, history: [...(d.chat.length ? [{ id: Date.now(), msgs: d.chat }] : []), ...d.history.filter(x => x.id !== h.id)] }))}>{h.msgs[0].text}</Text>
                  <Text style={s.del} onPress={() => setData(d => ({ ...d, history: d.history.filter(x => x.id !== h.id) }))}>Delete</Text>
                </View>)}
                {!data.chat.length && <Text style={s.text}>Ask me: “Where am I spending the most?”</Text>}
                {data.chat.map((m, i) => <Text key={i} style={[s.bubble, m.role === 'user' && s.mine]}>{m.text}</Text>)}
                <Field placeholder="Ask Nemo" value={form.msg || ''} onChangeText={set('msg')} />
                <Button label={busy ? 'Thinking…' : 'Send'} onPress={ask} />
              </>
            )}
            {!!error && <Text style={s.del}>{error}</Text>}
          </ScrollView>
          {!!data.name && !data.editing && (
            <View style={s.tabs}>
              {['Home', 'Nemo', 'More'].map(t => <Pressable key={t} style={s.tab} onPress={() => { setTab(t); setError(''); }}><Text style={[s.text, tab === t && { color: '#0B8F6F', fontWeight: '700' }]}>{t}</Text></Pressable>)}
            </View>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F4FAF8' },
  body: { padding: 20, gap: 12 },
  nemo: { alignSelf: 'center', width: 120, height: 100, borderRadius: 50, backgroundColor: '#1FD1A5', alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  face: { fontSize: 26, color: '#0E2A3B' },
  title: { fontSize: 28, fontWeight: '800', color: '#12302A' },
  text: { color: '#1F3A34', fontSize: 15 },
  input: { backgroundColor: '#FFFFFF', color: '#12302A', borderRadius: 12, padding: 14 },
  btn: { backgroundColor: '#1FD1A5', borderRadius: 24, padding: 14, alignItems: 'center' },
  btnText: { fontWeight: '700', color: '#0E2A3B' },
  track: { height: 10, borderRadius: 5, backgroundColor: '#DCEBE6', overflow: 'hidden' },
  fill: { height: 10, backgroundColor: '#1FD1A5' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#FFFFFF' },
  chipOn: { backgroundColor: '#BDF0E2' },
  item: { flexDirection: 'row', gap: 10, paddingVertical: 8, alignItems: 'center' },
  del: { color: '#B85C14' },
  bubble: { color: '#12302A', backgroundColor: '#FFFFFF', padding: 12, borderRadius: 14, alignSelf: 'flex-start', maxWidth: '85%' },
  mine: { backgroundColor: '#BDF0E2', alignSelf: 'flex-end' },
  tabs: { flexDirection: 'row', backgroundColor: '#FFFFFF' },
  tab: { flex: 1, alignItems: 'center', padding: 16 },
});
