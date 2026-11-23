import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';

const API_URL = (process.env.EXPO_PUBLIC_API_URL ||
  (Platform.OS === 'android' ? 'http://10.0.2.2:3000' : 'http://localhost:3000')).replace(/\/$/, '');
const emptyAccount = { nome: '', email: '', senha: '' };
const emptyProduct = { nome: '', descricao: '', preco: '' };
const money = centavos => 'R$ ' + (centavos / 100).toFixed(2).replace('.', ',');
const normalize = value => (value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

async function request(route, { method = 'GET', token, body } = {}) {
  let response;
  try {
    response = await fetch(API_URL + route, {
      method,
      headers: {
        ...(body && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: 'Bearer ' + token }),
      },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new Error('Não foi possível conectar à API. Confira se o servidor está ligado.');
  }
  if (response.status === 204) return;
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data.mensagem || 'Não foi possível concluir a operação.');
    error.status = response.status;
    throw error;
  }
  return data;
}

function Button({ children, onPress, secondary, disabled, label }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled}
      onPress={onPress} style={({ pressed }) => [
        styles.button, secondary && styles.secondary, (pressed || disabled) && styles.dimmed,
      ]}>
      <Text style={styles.buttonText}>{children}</Text>
    </Pressable>
  );
}

function Field({ label, ...props }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput accessibilityLabel={label} placeholderTextColor="#78716c" style={styles.input} {...props} />
    </View>
  );
}

export default function App() {
  const [session, setSession] = useState(null);
  const [screen, setScreen] = useState('login');
  const [account, setAccount] = useState(emptyAccount);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [cart, setCart] = useState({});
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(emptyProduct);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  function navigate(next) {
    setNotice('');
    setConfirmDelete(false);
    setScreen(next);
  }

  function resetSession() {
    setSession(null);
    setAccount(emptyAccount);
    setProducts([]);
    setOrders([]);
    setCart({});
    setQuery('');
    navigate('login');
  }

  async function perform(action) {
    if (busy) return;
    setNotice('');
    setBusy(true);
    try {
      await action();
    } catch (error) {
      if (session && error.status === 401) resetSession();
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!session || (screen !== 'menu' && screen !== 'orders')) return;
    let active = true;
    const isMenu = screen === 'menu';
    setLoading(true);
    request(isMenu ? '/produtos' : '/pedidos', { token: session.token })
      .then(data => { if (active) (isMenu ? setProducts : setOrders)(data); })
      .catch(error => {
        if (!active) return;
        if (error.status === 401) resetSession();
        setNotice(error.message);
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [session, screen]);

  const itensCarrinho = products.filter(item => cart[item.id]);
  const idsDisponiveis = products.map(produto => String(produto.id));
  const idsIndisponiveis = Object.keys(cart).filter(id => !idsDisponiveis.includes(id));
  const count = Object.values(cart).reduce((sum, quantity) => sum + quantity, 0);
  const total = itensCarrinho.reduce((sum, item) => sum + Math.round(item.preco * 100) * cart[item.id], 0);
  // Comparamos o texto sem acentos e sem diferenciar maiúsculas de minúsculas.
  const termo = normalize(query.trim());
  const filtered = products.filter(produto => {
    const texto = normalize(produto.nome + ' ' + (produto.descricao || ''));
    return texto.includes(termo);
  });

  // O carrinho guarda a quantidade de cada produto pelo ID.
  function removerDoCarrinho(ids) {
    setCart(anterior => {
      const atualizado = { ...anterior };
      for (const id of ids) {
        delete atualizado[id];
      }
      return atualizado;
    });
  }

  function alterarQuantidade(id, delta) {
    setCart(previous => {
      const next = { ...previous };
      const quantity = Math.min(99, (next[id] || 0) + delta);
      if (quantity > 0) next[id] = quantity;
      else delete next[id];
      return next;
    });
  }

  function editProduct(item) {
    setSelected(item || null);
    setForm(item ? { nome: item.nome, descricao: item.descricao || '', preco: String(item.preco).replace('.', ',') } : emptyProduct);
    navigate('form');
  }

  function saveProduct() {
    perform(async () => {
      const price = form.preco.trim().replace(',', '.');
      if (!/^\d+(\.\d{1,2})?$/.test(price)) throw new Error('Informe o preço com até duas casas decimais.');
      await request(selected ? '/produtos/' + selected.id : '/produtos', {
        method: selected ? 'PUT' : 'POST', token: session.token, body: { ...form, preco: Number(price) },
      });
      navigate('menu');
    });
  }

  function criarPedido() {
    perform(async () => {
      // O servidor usa os IDs e as quantidades para calcular o total do pedido.
      const itens = itensCarrinho.map(item => ({ produto_id: item.id, quantidade: cart[item.id] }));
      const order = await request('/pedidos', { method: 'POST', token: session.token, body: { itens } });
      setOrders(previous => [order, ...previous]);
      setCart({});
      navigate('orders');
    });
  }

  function simularPagamento(id) {
    perform(async () => {
      const paid = await request('/pedidos/' + id + '/pagar', { method: 'PATCH', token: session.token });
      setOrders(previous => previous.map(order => order.id === id ? paid : order));
    });
  }

  const registering = screen === 'register';
  const activeScreen = session ? screen : registering ? 'register' : 'login';

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.page}>
        <View style={styles.header}>
          <Text style={styles.brand}>Pastelaria da Vila</Text>
          <Text style={styles.subtitle}>{session ? 'Olá, ' + session.usuario.nome : 'Cardápio e pedidos'}</Text>
        </View>
        {session && (
          <View style={styles.row}>
            <Button secondary disabled={busy || screen === 'menu'} onPress={() => navigate('menu')}>Cardápio</Button>
            <Button secondary disabled={busy || screen === 'cart'} onPress={() => navigate('cart')}>{'Carrinho (' + count + ')'}</Button>
            <Button secondary disabled={busy || screen === 'orders'} onPress={() => navigate('orders')}>Pedidos</Button>
            <Button secondary disabled={busy} onPress={() => perform(async () => {
              await request('/logout', { method: 'POST', token: session.token });
              resetSession();
            })}>Sair</Button>
          </View>
        )}
        {!!notice && <Text accessibilityRole="alert" style={styles.notice}>{notice}</Text>}
        {busy && <ActivityIndicator color="#92400e" />}

        {!session && (
          <View style={styles.panel}>
            <Text style={styles.title}>{registering ? 'Criar conta' : 'Entrar'}</Text>
            {registering && <Field label="Nome" value={account.nome} maxLength={80}
              onChangeText={nome => setAccount({ ...account, nome })} />}
            <Field label="E-mail" value={account.email} autoCapitalize="none" keyboardType="email-address"
              onChangeText={email => setAccount({ ...account, email })} />
            <Field label="Senha" value={account.senha} secureTextEntry maxLength={128}
              onChangeText={senha => setAccount({ ...account, senha })} />
            <View style={styles.row}>
              <Button disabled={busy} onPress={() => perform(async () => {
                const data = await request(registering ? '/cadastro' : '/login', { method: 'POST', body: account });
                setAccount(emptyAccount);
                setSession(data);
                navigate('menu');
              })}>{registering ? 'Cadastrar' : 'Entrar'}</Button>
              <Button secondary disabled={busy} onPress={() => {
                setAccount({ ...account, senha: '' });
                navigate(registering ? 'login' : 'register');
              }}>{registering ? 'Voltar ao login' : 'Criar conta'}</Button>
            </View>
          </View>
        )}

        {activeScreen === 'menu' && (
          <>
            <View style={styles.toolbar}>
              <Text style={styles.title}>Cardápio</Text>
              <Button secondary onPress={() => editProduct()}>Novo produto</Button>
            </View>
            <Field label="Pesquisar produtos" placeholder="Ex.: queijo" value={query} onChangeText={setQuery} />
            {loading && <ActivityIndicator color="#92400e" />}
            {!loading && !filtered.length && !notice && <Text style={styles.muted}>Nenhum produto encontrado.</Text>}
            {filtered.map(item => (
              <View key={item.id} style={styles.panel}>
                <Text style={styles.itemTitle}>{item.nome}</Text>
                <Text style={styles.muted}>{item.descricao}</Text>
                <Text style={styles.price}>{money(Math.round(item.preco * 100))}</Text>
                <View style={styles.row}>
                  <Button disabled={(cart[item.id] || 0) >= 99} label={'Adicionar ' + item.nome} onPress={() => alterarQuantidade(item.id, 1)}>Adicionar</Button>
                  <Button secondary label={'Detalhes de ' + item.nome} onPress={() => { setSelected(item); navigate('details'); }}>Detalhes</Button>
                </View>
              </View>
            ))}
          </>
        )}

        {activeScreen === 'details' && selected && (
          <View style={styles.panel}>
            <Text style={styles.title}>{selected.nome}</Text>
            <Text style={styles.muted}>{selected.descricao || 'Sem descrição.'}</Text>
            <Text style={styles.price}>{money(Math.round(selected.preco * 100))}</Text>
            <View style={styles.row}>
              <Button disabled={busy || (cart[selected.id] || 0) >= 99} onPress={() => alterarQuantidade(selected.id, 1)}>Adicionar</Button>
              <Button secondary disabled={busy} onPress={() => editProduct(selected)}>Editar</Button>
              <Button secondary disabled={busy} onPress={() => setConfirmDelete(true)}>Excluir</Button>
            </View>
            {confirmDelete && <>
              <Text style={styles.notice}>Excluir este produto do cardápio?</Text>
              <View style={styles.row}>
                <Button disabled={busy} onPress={() => perform(async () => {
                  await request('/produtos/' + selected.id, { method: 'DELETE', token: session.token });
                  removerDoCarrinho([selected.id]);
                  navigate('menu');
                })}>Confirmar exclusão</Button>
                <Button secondary disabled={busy} onPress={() => setConfirmDelete(false)}>Cancelar</Button>
              </View>
            </>}
          </View>
        )}

        {activeScreen === 'form' && (
          <View style={styles.panel}>
            <Text style={styles.title}>{selected ? 'Editar produto' : 'Novo produto'}</Text>
            <Field label="Nome" value={form.nome} maxLength={100} onChangeText={nome => setForm({ ...form, nome })} />
            <Field label="Descrição" value={form.descricao} multiline maxLength={400}
              onChangeText={descricao => setForm({ ...form, descricao })} />
            <Field label="Preço (R$)" value={form.preco} keyboardType="decimal-pad"
              onChangeText={preco => setForm({ ...form, preco })} />
            <Button disabled={busy} onPress={saveProduct}>Salvar produto</Button>
          </View>
        )}

        {activeScreen === 'cart' && (
          <>
            <Text style={styles.title}>Carrinho</Text>
            {count === 0 && <Text style={styles.muted}>Seu carrinho está vazio.</Text>}
            {itensCarrinho.map(item => (
              <View style={styles.panel} key={item.id}>
                <Text style={styles.itemTitle}>{item.nome}</Text>
                <Text style={styles.price}>{money(Math.round(item.preco * 100) * cart[item.id])}</Text>
                <View style={styles.row}>
                  <Button secondary disabled={busy} label={'Diminuir ' + item.nome} onPress={() => alterarQuantidade(item.id, -1)}>−</Button>
                  <Text style={styles.label}>{cart[item.id]}</Text>
                  <Button secondary disabled={busy || cart[item.id] >= 99} label={'Aumentar ' + item.nome} onPress={() => alterarQuantidade(item.id, 1)}>+</Button>
                </View>
              </View>
            ))}
            {!!idsIndisponiveis.length && <View style={styles.panel}>
              <Text style={styles.muted}>O carrinho contém produtos que saíram do cardápio.</Text>
              <Button secondary onPress={() => removerDoCarrinho(idsIndisponiveis)}>
                Remover produtos indisponíveis
              </Button>
            </View>}
            {!!itensCarrinho.length && <View style={styles.panel}>
              <Text style={styles.itemTitle}>{'Total: ' + money(total)}</Text>
              <Button disabled={busy || !!idsIndisponiveis.length} onPress={criarPedido}>Criar pedido</Button>
            </View>}
          </>
        )}

        {activeScreen === 'orders' && (
          <>
            <Text style={styles.title}>Meus pedidos</Text>
            {loading && <ActivityIndicator color="#92400e" />}
            {!loading && !orders.length && !notice && <Text style={styles.muted}>Você ainda não fez pedidos.</Text>}
            {orders.map(order => (
              <View style={styles.panel} key={order.id}>
                <View style={styles.toolbar}>
                  <Text style={styles.itemTitle}>{'Pedido #' + order.id}</Text>
                  <Text style={[styles.label, order.status === 'pago' && styles.paid]}>
                    {order.status === 'pago' ? 'Pago' : 'Pendente'}
                  </Text>
                </View>
                {order.itens.map(item => <Text style={styles.muted} key={item.produto_id}>{item.quantidade + ' × ' + item.nome}</Text>)}
                <Text style={styles.price}>{money(order.total_centavos)}</Text>
                {order.status === 'pendente' && <Button disabled={busy || loading} onPress={() => simularPagamento(order.id)}>Simular pagamento</Button>}
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fffaf0' },
  page: { width: '100%', maxWidth: 620, alignSelf: 'center', padding: 16, paddingTop: 30, paddingBottom: 40, gap: 14 },
  header: { backgroundColor: '#fbbf24', padding: 20, borderRadius: 12 },
  brand: { color: '#451a03', fontSize: 26, fontWeight: 'bold' },
  subtitle: { color: '#78350f', marginTop: 4, fontSize: 15 },
  title: { color: '#451a03', fontSize: 22, fontWeight: 'bold' },
  itemTitle: { color: '#451a03', fontSize: 18, fontWeight: 'bold' },
  muted: { color: '#62564c', fontSize: 15 },
  price: { color: '#92400e', fontSize: 17, fontWeight: 'bold' },
  paid: { color: '#166534' },
  notice: { color: '#991b1b', backgroundColor: '#fef2f2', padding: 10, borderRadius: 8 },
  panel: { backgroundColor: '#fff', borderColor: '#f2dca0', borderWidth: 1, borderRadius: 12, padding: 16, gap: 9 },
  toolbar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  field: { gap: 5 },
  label: { color: '#451a03', fontWeight: 'bold', fontSize: 14 },
  input: { borderWidth: 1, borderColor: '#d6c4a6', backgroundColor: '#fff', color: '#451a03', borderRadius: 8, padding: 10, fontSize: 16 },
  button: { alignSelf: 'flex-start', justifyContent: 'center', minHeight: 44, backgroundColor: '#fbbf24', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  secondary: { backgroundColor: '#fef3c7' },
  dimmed: { opacity: 0.55 },
  buttonText: { color: '#451a03', fontSize: 14, fontWeight: 'bold' },
});
