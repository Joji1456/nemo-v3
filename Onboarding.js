import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { api } from './api';

const PER_MONTH = { Weekly: 52 / 12, 'Every 2 weeks': 26 / 12, Monthly: 1, Yearly: 1 / 12 };
const GOALS = ['Build savings', 'Spend less', 'Manage expenses', 'Reduce debt', 'Big purchase', 'Financial wellness'];
const HARD = ['I find it hard to save', 'I spend more than planned', 'I don’t know how to split my pay', 'Expenses are hard to manage', 'I have no clear plan'];
const STEPS = [
  { title: 'Tell me about you', fields: ['name', 'age', 'employment', 'occupation'] },
  { title: 'What do you usually take home?', fields: ['pay', 'incomeSource', 'otherMonthlyIncome'] },
  { title: 'What does a month cost you?', expenses: true },
  { title: 'Savings and commitments', fields: ['currentSavings', 'totalDebt', 'monthlyDebtPayment', 'otherCommitments'] },
  { title: 'What should I help with?', pick: 'goals', options: GOALS },
  { title: 'What’s hard right now?', pick: 'challenges', options: HARD },
  { title: 'Set your monthly budget', fields: ['budget'] },
];
const LABEL = { name: 'Name', age: 'Age', employment: 'Employment status', occupation: 'Occupation (optional)', pay: 'Pay amount (₹)', incomeSource: 'Main income source', otherMonthlyIncome: 'Other monthly income (₹)', currentSavings: 'Current savings (₹)', totalDebt: 'Total debt (₹)', monthlyDebtPayment: 'Monthly debt repayment (₹)', otherCommitments: 'Other monthly commitments (₹)', budget: 'Monthly budget (₹)' };
const TEXT = ['name', 'employment', 'occupation', 'incomeSource'];

export default function Onboarding({ data, setData, token, cats, s, Field, Button, Nemo }) {
  const [a, setA] = useState(data.draft || data.answers || { frequency: 'Monthly', plan: {}, goals: [], challenges: [] });
  const [step, setStep] = useState(0);
  const [intro, setIntro] = useState('');
  const [error, setError] = useState('');
  const q = STEPS[step];
  const set = (k, v) => setA(x => ({ ...x, [k]: v }));
  const income = Math.round((Number(a.pay) || 0) * PER_MONTH[a.frequency] + (Number(a.otherMonthlyIncome) || 0));
  const planned = Object.values(a.plan).reduce((t, v) => t + (Number(v) || 0), 0) + (Number(a.monthlyDebtPayment) || 0) + (Number(a.otherCommitments) || 0);
  const speak = async () => {
    try {
      const o = await api('/profile', { text: intro }, token);
      setA(x => ({ ...x, name: o.name || x.name, pay: o.income ? String(o.income) : x.pay, frequency: o.income ? 'Monthly' : x.frequency, budget: o.budget ? String(o.budget) : x.budget }));
    } catch { setError('I could not read that. Type your answers instead.'); }
  };
  const next = () => {
    if (step === 0 && !a.name?.trim()) return setError('Tell me your name.');
    if (step === 1 && !(income > 0)) return setError('Enter your pay.');
    if (step === 6 && !(Number(a.budget) > 0)) return setError('Enter a budget.');
    setError('');
    if (step < STEPS.length - 1) { setStep(step + 1); setData(d => ({ ...d, draft: a })); }
    else setData(d => ({ ...d, answers: a, draft: null, editing: false, name: a.name.trim(), income, budget: Number(a.budget) }));
  };
  const Choice = ({ label, on, press }) => (
    <Pressable onPress={press} style={[s.chip, on && s.chipOn]}><Text style={s.text}>{label}</Text></Pressable>
  );
  return (
    <View style={{ gap: 12 }}>
      <View style={s.track}><View style={[s.fill, { width: `${(step + 1) / STEPS.length * 100}%` }]} /></View>
      <Nemo mood={planned > income && income > 0 ? 'worried' : 'happy'} />
      <Text style={s.title}>{q.title}</Text>
      {step === 0 && <>
        <Field placeholder="Voice: tap your keyboard mic and say name, income, budget" multiline value={intro} onChangeText={setIntro} />
        <Button label="Fill from what I said" onPress={speak} />
      </>}
      {step === 1 && <View style={s.row}>{Object.keys(PER_MONTH).map(f => <Choice key={f} label={f} on={a.frequency === f} press={() => set('frequency', f)} />)}</View>}
      {q.fields?.map(k => <View key={k}>
        <Text style={s.text}>{LABEL[k]}</Text>
        <Field value={a[k] || ''} keyboardType={TEXT.includes(k) ? 'default' : 'numeric'} onChangeText={v => set(k, v)} />
      </View>)}
      {step === 1 && <Text style={s.text}>Estimated monthly income: ₹{income}</Text>}
      {q.expenses && cats.map(c => <View key={c}>
        <Text style={s.text}>{c} (₹ a month)</Text>
        <Field value={a.plan[c] || ''} keyboardType="numeric" onChangeText={v => set('plan', { ...a.plan, [c]: v })} />
      </View>)}
      {q.pick && <View style={s.row}>{q.options.map(o => <Choice key={o} label={o} on={a[q.pick].includes(o)}
        press={() => set(q.pick, a[q.pick].includes(o) ? a[q.pick].filter(x => x !== o) : [...a[q.pick], o])} />)}</View>}
      {step === 6 && <Text style={s.text}>Your estimated monthly costs are ₹{planned}.</Text>}
      {!!error && <Text style={s.del}>{error}</Text>}
      <Button label={step === 6 ? 'See my dashboard' : 'Continue'} onPress={next} />
      {step > 0 && <Text style={s.del} onPress={() => { setStep(step - 1); setError(''); }}>Back</Text>}
    </View>
  );
}
