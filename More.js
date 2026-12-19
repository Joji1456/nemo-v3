import { useState } from 'react';
import { Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { api } from './api';

export default function More({ data, setData, token, logout, cats, s, Field, Button }) {
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState('');
  const num = v => Number(v) || 0;
  const patch = p => setData(d => ({ ...d, ...p }));
  const goal = data.goal || {};

  const upload = async () => {
    try {
      const r = await DocumentPicker.getDocumentAsync({ type: 'application/pdf' });
      if (r.canceled) return;
      const f = r.assets[0];
      if (f.size > 8e6) return setStatus('Choose a PDF under 8 MB.');
      setStatus(`Reading ${f.name}…`);
      const out = await api('/statement', { pdf: await new File(f.uri).base64() }, token);
      setRows(out.rows);
      setStatus(out.rows.length ? `Check ${out.rows.length} transactions from ${f.name}.` : 'No transactions found.');
    } catch { setStatus('Could not process that PDF.'); }
  };
  const edit = (i, p) => setRows(rows.map((r, j) => j === i ? { ...r, ...p } : r));
  const confirm = () => {
    const add = rows.map((r, i) => ({ ...r, id: Date.now() + i, amount: num(r.amount) }));
    setData(d => ({ ...d,
      expenses: [...add.filter(r => r.type === 'expense'), ...d.expenses],
      credits: [...add.filter(r => r.type === 'income'), ...(d.credits || [])] }));
    setRows([]); setStatus('Added.');
  };
  const [smsText, setSmsText] = useState('');
  const importSms = async () => {
    if (!smsText.trim()) return setStatus('Paste your bank/UPI SMS messages above.');
    try {
      setStatus('Parsing SMS…');
      const out = await api('/statement', { sms: smsText }, token);
      setRows(out.rows);
      setStatus(out.rows.length ? `Found ${out.rows.length} transactions.` : 'No transactions found in SMS.');
    } catch (e) { setStatus('Could not parse SMS: ' + e.message); }
  };
  const remind = async () => {
    try {
      const N = require('expo-notifications');
      await N.setNotificationChannelAsync('default', { name: 'Reminders', importance: N.AndroidImportance.DEFAULT });
      await N.cancelAllScheduledNotificationsAsync();
      if (data.reminder) { patch({ reminder: false }); return setStatus('Reminder off.'); }
      if (!(await N.requestPermissionsAsync()).granted) return setStatus('Allow notifications in phone settings.');
      await N.scheduleNotificationAsync({ content: { title: 'Nemo', body: 'Log today’s spending and check your budget.' },
        trigger: { type: N.SchedulableTriggerInputTypes.DAILY, hour: 20, minute: 0 } });
      patch({ reminder: true }); setStatus('Reminder set for 8 PM daily.');
    } catch { setStatus('Reminders need a development build or APK.'); }
  };

  return (
    <View style={{ gap: 12 }}>
      <Button label="Upload bank statement (PDF)" onPress={upload} />
      <Field placeholder="Paste bank/UPI SMS messages here" value={smsText} onChangeText={setSmsText} multiline numberOfLines={4} />
      <Button label="Import from SMS" onPress={importSms} />
      {!!status && <Text style={s.text}>{status}</Text>}
      {rows.map((r, i) => (
        <View key={i} style={s.row}>
          <Text style={s.text}>{r.date} {r.type}, {r.cat}</Text>
          <Field value={r.note ?? ''} onChangeText={note => edit(i, { note })} />
          <Field value={String(r.amount ?? '')} keyboardType="numeric" onChangeText={amount => edit(i, { amount })} />
          <Text style={s.del} onPress={() => setRows(rows.filter((_, j) => j !== i))}>Remove</Text>
        </View>
      ))}
      {!!rows.length && <Button label="Confirm transactions" onPress={confirm} />}

      <Text style={s.text}>Monthly income (₹)</Text>
      <Field defaultValue={String(data.income)} keyboardType="numeric" onChangeText={v => patch({ income: num(v) })} />
      <Text style={s.text}>Monthly budget (₹)</Text>
      <Field defaultValue={String(data.budget)} keyboardType="numeric" onChangeText={v => patch({ budget: num(v) })} />
      <Text style={s.text}>Category budgets</Text>
      {cats.map(c => {
        const used = data.expenses.filter(e => e.cat === c && e.date?.startsWith(new Date().toISOString().slice(0, 7))).reduce((a, e) => a + e.amount, 0);
        const max = data.catBudgets?.[c];
        return <View key={c}>
          <Text style={max && used > max ? s.del : s.text}>{c}: spent ₹{used}{max ? ` of ₹${max}` : ''}</Text>
          <Field placeholder="Budget" keyboardType="numeric" defaultValue={max ? String(max) : ''} onChangeText={v => setData(d => ({ ...d, catBudgets: { ...d.catBudgets, [c]: num(v) } }))} />
        </View>;
      })}
      <Text style={s.text}>Savings goal: saved ₹{goal.saved || 0} of ₹{goal.target || 0}</Text>
      {['name', 'target', 'saved'].map(k => <Field key={k} placeholder={'Goal ' + k} keyboardType={k === 'name' ? 'default' : 'numeric'} defaultValue={String(goal[k] || '')}
        onChangeText={v => setData(d => ({ ...d, goal: { ...d.goal, [k]: k === 'name' ? v : num(v) } }))} />)}
      <Button label={data.reminder ? 'Turn off daily reminder' : 'Turn on daily reminder'} onPress={remind} />
      <Button label="Log out" onPress={logout} />
    </View>
  );
}
