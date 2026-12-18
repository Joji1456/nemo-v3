import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

const rs = n => '₹' + Math.round(n).toLocaleString('en-IN');
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

export default function Home({ data, setData, cats, ask, s, Field, Button }) {
  const [f, setF] = useState({ cat: cats[0] });
  const [error, setError] = useState('');
  const month = today().slice(0, 7);
  const list = data.expenses.filter(e => e.date?.startsWith(month));
  const spent = list.reduce((t, e) => t + e.amount, 0);
  const byCat = cats.map(c => [c, list.filter(e => e.cat === c).reduce((t, e) => t + e.amount, 0)]).filter(x => x[1]).sort((x, y) => y[1] - x[1]);
  const left = data.income - spent;
  const save = () => {
    const amount = Number(f.amount), date = f.date || today();
    if (!(amount > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return setError('Enter an amount and a date as YYYY-MM-DD.');
    const item = { id: f.id || Date.now(), amount, date, cat: f.cat, note: f.note || f.cat };
    setData(d => ({ ...d, expenses: f.id ? d.expenses.map(e => e.id === f.id ? item : e) : [item, ...d.expenses] }));
    setF({ cat: f.cat }); setError('');
  };
  return (
    <View style={{ gap: 12 }}>
      <Text style={s.title}>{rs(left)} left this month</Text>
      <Text style={s.text}>Income (your estimate) {rs(data.income)}{'\n'}Spent (recorded) {rs(spent)} of {rs(data.budget)} budget</Text>
      <View style={s.track}><View style={[s.fill, { width: `${Math.min(100, spent / (data.budget || 1) * 100)}%` }, spent > data.budget && { backgroundColor: '#E8833A' }]} /></View>
      <Text style={s.text}>{!byCat.length ? 'Add an expense and I’ll show where your money goes.'
        : spent > data.budget ? `You are ${rs(spent - data.budget)} over budget. Start with ${byCat[0][0]}.`
        : `${byCat[0][0]} is your biggest spend. You have ${rs(data.budget - spent)} of budget left.`}</Text>
      {byCat.map(([c, v]) => <View key={c}>
        <Text style={s.text}>{c} {rs(v)}</Text>
        <View style={s.track}><View style={[s.fill, { width: `${v / spent * 100}%` }]} /></View>
      </View>)}
      <Button label="Ask Nemo" onPress={ask} />
      <Field placeholder="Amount (₹)" keyboardType="numeric" value={f.amount || ''} onChangeText={amount => setF({ ...f, amount })} />
      <Field placeholder="Description" value={f.note || ''} onChangeText={note => setF({ ...f, note })} />
      <Field placeholder={`Date (${today()})`} value={f.date || ''} onChangeText={date => setF({ ...f, date })} />
      <View style={s.row}>{cats.map(c => <Pressable key={c} onPress={() => setF({ ...f, cat: c })} style={[s.chip, c === f.cat && s.chipOn]}><Text style={s.text}>{c}</Text></Pressable>)}</View>
      <Button label={f.id ? 'Save changes' : 'Add expense'} onPress={save} />
      {!!error && <Text style={s.del}>{error}</Text>}
      {data.expenses.slice(0, 20).map(e => <View key={e.id} style={s.item}>
        <Text style={[s.text, { flex: 1 }]} onPress={() => setF({ ...e, amount: String(e.amount) })}>{e.note}, {e.date} (tap to edit)</Text>
        <Text style={s.text}>{rs(e.amount)}</Text>
        <Text style={s.del} onPress={() => setData(d => ({ ...d, expenses: d.expenses.filter(x => x.id !== e.id) }))}>Delete</Text>
      </View>)}
      <Text style={s.del} onPress={() => setData(d => ({ ...d, editing: true }))}>Edit my profile answers</Text>
    </View>
  );
}
