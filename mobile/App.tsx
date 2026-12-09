import { useEffect, useState } from 'react'
import { ActivityIndicator, Alert, FlatList, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import * as SecureStore from 'expo-secure-store'

const API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL || 'http://192.168.1.100:8000/api/v1'

type Session = { accessToken: string; user: { name: string; role: string; phone: string }; tenant: { name: string } }
type Client = { id: string; name: string; status: string; taxpayerType: string; advisor: string }
type Filing = { id: string; clientName: string; taxTypes: string[]; status: string; dueDate: string }

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [booting, setBooting] = useState(true)
  const [tab, setTab] = useState<'home' | 'tasks' | 'clients' | 'approvals' | 'me'>('home')
  const [phone, setPhone] = useState('13900000001')
  const [password, setPassword] = useState('demo123456')
  const [busy, setBusy] = useState(false)
  const [clients, setClients] = useState<Client[]>([])
  const [filings, setFilings] = useState<Filing[]>([])

  useEffect(() => {
    SecureStore.getItemAsync('fintax_session').then((raw) => {
      if (raw) setSession(JSON.parse(raw))
    }).finally(() => setBooting(false))
  }, [])

  const request = async (path: string, options: RequestInit = {}) => {
    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...(session ? { Authorization: `Bearer ${session.accessToken}` } : {}), ...(options.headers || {}) },
    })
    if (!response.ok) throw new Error((await response.json().catch(() => ({}))).detail || `请求失败 ${response.status}`)
    return response.json()
  }

  const login = async () => {
    setBusy(true)
    try {
      const response = await fetch(`${API_BASE}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone, password }) })
      if (!response.ok) throw new Error('手机号或密码错误')
      const data = await response.json()
      const next = { accessToken: data.accessToken, user: data.user, tenant: data.tenant }
      await SecureStore.setItemAsync('fintax_session', JSON.stringify(next))
      setSession(next)
    } catch (error) {
      Alert.alert('登录失败', error instanceof Error ? error.message : '请检查网络和账号')
    } finally { setBusy(false) }
  }

  const loadData = async () => {
    try {
      const [clientRows, filingRows] = await Promise.all([request('/clients'), request('/tax/filings')])
      setClients(clientRows)
      setFilings(filingRows)
    } catch (error) {
      Alert.alert('数据加载失败', error instanceof Error ? error.message : '请稍后重试')
    }
  }

  useEffect(() => { if (session) void loadData() }, [session])

  if (booting) return <View style={styles.center}><ActivityIndicator color="#f97316" /><Text style={styles.muted}>正在恢复登录状态…</Text></View>

  if (!session) return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.login}>
        <View style={styles.logo}><Text style={styles.logoText}>财</Text></View>
        <Text style={styles.title}>财税云台</Text>
        <Text style={styles.muted}>企业主与代账员工移动端</Text>
        <TextInput style={styles.input} value={phone} onChangeText={setPhone} placeholder="手机号" keyboardType="phone-pad" />
        <TextInput style={styles.input} value={password} onChangeText={setPassword} placeholder="密码" secureTextEntry />
        <Pressable style={styles.primary} onPress={login} disabled={busy}><Text style={styles.primaryText}>{busy ? '登录中…' : '登录'}</Text></Pressable>
        <Text style={styles.hint}>API: {API_BASE}</Text>
      </ScrollView>
    </SafeAreaView>
  )

  const openTasks = filings.filter((item) => item.status !== '已申报')
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="light" />
      <View style={styles.header}><View><Text style={styles.headerTitle}>{session.tenant.name}</Text><Text style={styles.headerSub}>{session.user.name} · {session.user.role}</Text></View><Pressable onPress={() => { SecureStore.deleteItemAsync('fintax_session'); setSession(null) }}><Text style={styles.logout}>退出</Text></Pressable></View>
      <View style={styles.body}>
        {tab === 'home' && <ScrollView><Text style={styles.sectionTitle}>今日概览</Text><View style={styles.row}><View style={styles.metric}><Text style={styles.metricValue}>{clients.length}</Text><Text style={styles.muted}>服务客户</Text></View><View style={styles.metric}><Text style={styles.metricValue}>{openTasks.length}</Text><Text style={styles.muted}>待办申报</Text></View><View style={styles.metric}><Text style={styles.metricValue}>{filings.filter((item) => item.status === '已申报').length}</Text><Text style={styles.muted}>已申报</Text></View></View><Text style={styles.sectionTitle}>征期提醒</Text>{openTasks.slice(0, 5).map((item) => <View key={item.id} style={styles.card}><Text style={styles.cardTitle}>{item.clientName}</Text><Text style={styles.muted}>{item.taxTypes.join('、')} · 截止 {item.dueDate}</Text><Text style={styles.badge}>{item.status}</Text></View>)}</ScrollView>}
        {tab === 'tasks' && <FlatList data={openTasks} keyExtractor={(item) => item.id} renderItem={({ item }) => <View style={styles.card}><Text style={styles.cardTitle}>{item.clientName}</Text><Text style={styles.muted}>{item.taxTypes.join('、')} · {item.dueDate}</Text></View>} ListEmptyComponent={<Text style={styles.muted}>暂无待办</Text>} />}
        {tab === 'clients' && <FlatList data={clients} keyExtractor={(item) => item.id} renderItem={({ item }) => <View style={styles.card}><Text style={styles.cardTitle}>{item.name}</Text><Text style={styles.muted}>{item.taxpayerType} · {item.advisor} · {item.status}</Text></View>} />}
        {tab === 'approvals' && <ScrollView><Text style={styles.sectionTitle}>审批中心</Text><View style={styles.card}><Text style={styles.cardTitle}>开票/申报审批</Text><Text style={styles.muted}>请在桌面端或 AI 助手审批高风险动作；移动端支持查看和提醒。</Text></View></ScrollView>}
        {tab === 'me' && <ScrollView><Text style={styles.sectionTitle}>我的</Text><View style={styles.card}><Text style={styles.cardTitle}>{session.user.name}</Text><Text style={styles.muted}>{session.user.phone} · {session.tenant.name}</Text></View><View style={styles.card}><Text style={styles.cardTitle}>安全设置</Text><Text style={styles.muted}>登录状态由 Refresh Token 与会话管理控制。</Text></View></ScrollView>}
      </View>
      <View style={styles.tabs}>{[['home','首页'],['tasks','任务'],['clients','客户'],['approvals','审批'],['me','我的']].map(([key, label]) => <Pressable key={key} onPress={() => setTab(key as typeof tab)} style={styles.tab}><Text style={[styles.tabText, tab === key && styles.tabActive]}>{label}</Text></Pressable>)}</View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f4f6f9' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  login: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  logo: { width: 56, height: 56, borderRadius: 16, backgroundColor: '#f97316', alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  logoText: { color: '#fff', fontSize: 26, fontWeight: '700' },
  title: { fontSize: 24, fontWeight: '700', color: '#172033', textAlign: 'center', marginTop: 16 },
  muted: { color: '#687386', fontSize: 12, lineHeight: 18 },
  hint: { color: '#94a3b8', fontSize: 10, textAlign: 'center', marginTop: 16 },
  input: { height: 48, borderRadius: 12, borderWidth: 1, borderColor: '#e6e9ef', backgroundColor: '#fff', paddingHorizontal: 14, marginTop: 12, color: '#172033' },
  primary: { height: 48, borderRadius: 12, backgroundColor: '#f97316', alignItems: 'center', justifyContent: 'center', marginTop: 16 },
  primaryText: { color: '#fff', fontWeight: '600' },
  header: { backgroundColor: '#f97316', paddingHorizontal: 20, paddingVertical: 18, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerTitle: { color: '#fff', fontSize: 16, fontWeight: '700' },
  headerSub: { color: '#ffedd5', fontSize: 10, marginTop: 4 },
  logout: { color: '#fff', fontSize: 12 },
  body: { flex: 1, padding: 16 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#172033', marginBottom: 12, marginTop: 8 },
  row: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  metric: { flex: 1, backgroundColor: '#fff', borderRadius: 14, padding: 14 },
  metricValue: { fontSize: 24, fontWeight: '700', color: '#f97316' },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 10 },
  cardTitle: { fontSize: 13, fontWeight: '600', color: '#172033', marginBottom: 4 },
  badge: { alignSelf: 'flex-start', marginTop: 8, backgroundColor: '#ffedd5', color: '#c2410c', fontSize: 10, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  tabs: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#e6e9ef', backgroundColor: '#fff', paddingVertical: 8 },
  tab: { flex: 1, alignItems: 'center' },
  tabText: { fontSize: 10, color: '#94a3b8' },
  tabActive: { color: '#f97316', fontWeight: '700' },
})
