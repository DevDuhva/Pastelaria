import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, SafeAreaView, ScrollView, Text, TextInput, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import styles from './style';

// Endereço da API. No celular físico, crie um .env.local com o IP do computador.
const API_URL = (process.env.EXPO_PUBLIC_API_URL ||
  (Platform.OS === 'android' ? 'http://10.0.2.2:3000' : 'http://localhost:3000')).replace(/\/$/, '');

const contaVazia = { nome: '', email: '', senha: '' };
const produtoVazio = { nome: '', descricao: '', preco: '' };

// 850 centavos -> "R$ 8,50"
function money(centavos) {
  return 'R$ ' + (centavos / 100).toFixed(2).replace('.', ',');
}

// Tira os acentos para a busca achar "cafe" quando o produto é "Café"
function normalize(texto) {
  return (texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

// Função usada para chamar a API
async function request(rota, opcoes = {}) {
  const metodo = opcoes.method || 'GET';
  const token = opcoes.token;
  const corpo = opcoes.body;
  const headers = {};

  if (corpo) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = 'Bearer ' + token;

  let resposta;
  try {
    resposta = await fetch(API_URL + rota, { method: metodo, headers, body: corpo ? JSON.stringify(corpo) : undefined });
  } catch {
    throw new Error('Não foi possível conectar à API. Confira se o servidor está ligado.');
  }

  if (resposta.status === 204) return; // logout não devolve conteúdo

  const dados = await resposta.json();
  if (!resposta.ok) {
    const erro = new Error(dados.mensagem || 'Não foi possível concluir a operação.');
    erro.status = resposta.status;
    throw erro;
  }
  return dados;
}

// Botão, campo e crachá de preço: usados em várias telas
function Button({ title, onPress, secondary, disabled }) {
  return (
    <Pressable disabled={disabled} onPress={onPress} style={({ pressed }) => [
      styles.button,
      secondary && styles.buttonSecondary,
      (pressed || disabled) && styles.buttonDisabled,
    ]}>
      <Text style={[styles.buttonText, secondary && styles.buttonTextSecondary]}>{title}</Text>
    </Pressable>
  );
}

function Field({ label, ...props }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput placeholderTextColor="#a8a29e" style={styles.input} {...props} />
    </View>
  );
}

function Preco({ valor }) {
  return <View style={styles.priceBadge}><Text style={styles.price}>{valor}</Text></View>;
}

export default function App() {
  const [session, setSession] = useState(null);
  const [screen, setScreen] = useState('login');
  const [account, setAccount] = useState(contaVazia);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [cart, setCart] = useState({});
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(produtoVazio);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  function navigate(tela) {
    setNotice('');
    setConfirmDelete(false);
    setScreen(tela);
  }

  function resetSession() {
    setSession(null);
    setAccount(contaVazia);
    setProducts([]);
    setOrders([]);
    setCart({});
    setQuery('');
    navigate('login');
  }

  // Trava os botões e mostra o erro caso a operação dê errado
  async function perform(action) {
    if (busy) return;
    setNotice('');
    setBusy(true);
    try {
      await action();
    } catch (erro) {
      if (session && erro.status === 401) resetSession();
      setNotice(erro.message);
    } finally {
      setBusy(false);
    }
  }

  // Ao abrir o cardápio ou os pedidos, busca os dados na API
  useEffect(() => {
    if (!session || (screen !== 'menu' && screen !== 'orders')) return;
    let ativo = true;
    setLoading(true);

    async function carregar() {
      try {
        const dados = await request(screen === 'menu' ? '/produtos' : '/pedidos', { token: session.token });
        if (!ativo) return;
        if (screen === 'menu') setProducts(dados);
        else setOrders(dados);
      } catch (erro) {
        if (!ativo) return;
        if (erro.status === 401) resetSession();
        setNotice(erro.message);
      } finally {
        if (ativo) setLoading(false);
      }
    }

    carregar();
    return () => { ativo = false; };
  }, [session, screen]);

  // Carrinho: itens, quantidade total e valor total (em centavos)
  const itensCarrinho = products.filter(item => cart[item.id]);
  const idsIndisponiveis = Object.keys(cart).filter(id => !products.some(p => String(p.id) === id));
  const count = Object.values(cart).reduce((soma, qtd) => soma + qtd, 0);
  const total = itensCarrinho.reduce((soma, item) => soma + Math.round(item.preco * 100) * cart[item.id], 0);

  // Busca ignorando acentos e maiúsculas
  const termo = normalize(query.trim());
  const filtered = products.filter(p => normalize(p.nome + ' ' + (p.descricao || '')).includes(termo));

  function alterarQuantidade(id, delta) {
    setCart(anterior => {
      const atualizado = { ...anterior };
      const quantidade = Math.min(99, (atualizado[id] || 0) + delta);
      if (quantidade > 0) atualizado[id] = quantidade;
      else delete atualizado[id];
      return atualizado;
    });
  }

  function removerDoCarrinho(ids) {
    setCart(anterior => {
      const atualizado = { ...anterior };
      for (const id of ids) delete atualizado[id];
      return atualizado;
    });
  }

  function editProduct(item) {
    setSelected(item || null);
    setForm(item ? { nome: item.nome, descricao: item.descricao || '', preco: String(item.preco).replace('.', ',') } : produtoVazio);
    navigate('form');
  }

  function saveProduct() {
    perform(async () => {
      const preco = form.preco.trim().replace(',', '.');
      if (!/^\d+(\.\d{1,2})?$/.test(preco)) throw new Error('Informe o preço com até duas casas decimais.');
      await request(selected ? '/produtos/' + selected.id : '/produtos', {
        method: selected ? 'PUT' : 'POST', token: session.token, body: { ...form, preco: Number(preco) },
      });
      navigate('menu');
    });
  }

  function criarPedido() {
    perform(async () => {
      // A API usa os IDs e as quantidades para calcular o total
      const itens = itensCarrinho.map(item => ({ produto_id: item.id, quantidade: cart[item.id] }));
      const pedido = await request('/pedidos', { method: 'POST', token: session.token, body: { itens } });
      setOrders(anterior => [pedido, ...anterior]);
      setCart({});
      navigate('orders');
    });
  }

  function simularPagamento(id) {
    perform(async () => {
      const pago = await request('/pedidos/' + id + '/pagar', { method: 'PATCH', token: session.token });
      setOrders(anterior => anterior.map(pedido => pedido.id === id ? pago : pedido));
    });
  }

  const registering = screen === 'register';
  let telaAtual = session ? screen : registering ? 'register' : 'login';

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.page}>

        <View style={styles.header}>
          <Text style={styles.brand}>🥐 Pastelaria da Vila</Text>
          <Text style={styles.tagline}>Feito na hora, servido com carinho</Text>
          {!!session && <Text style={styles.subtitle}>Olá, {session.usuario.nome}!</Text>}
        </View>

        {!!session && <View style={styles.nav}>
          <Button title="Cardápio" secondary disabled={busy || screen === 'menu'} onPress={() => navigate('menu')} />
          <Button title={'🛒 Carrinho (' + count + ')'} secondary disabled={busy || screen === 'cart'} onPress={() => navigate('cart')} />
          <Button title="Pedidos" secondary disabled={busy || screen === 'orders'} onPress={() => navigate('orders')} />
          <Button title="Sair" secondary disabled={busy} onPress={() => perform(async () => {
            await request('/logout', { method: 'POST', token: session.token });
            resetSession();
          })} />
        </View>}

        {!!notice && <View style={styles.notice}><Text style={styles.noticeText}>{notice}</Text></View>}
        {busy && <ActivityIndicator color="#b45309" />}

        {/* Login e cadastro */}
        {!session && <View style={styles.panel}>
          <Text style={styles.title}>{registering ? '✨ Criar conta' : '👋 Entrar'}</Text>
          <Text style={styles.muted}>{registering ? 'Cadastre-se para fazer seus pedidos.' : 'Entre com sua conta para continuar.'}</Text>
          {registering && <Field label="Nome" value={account.nome} maxLength={80} onChangeText={nome => setAccount({ ...account, nome })} />}
          <Field label="E-mail" value={account.email} autoCapitalize="none" keyboardType="email-address" onChangeText={email => setAccount({ ...account, email })} />
          <Field label="Senha" value={account.senha} secureTextEntry maxLength={128} onChangeText={senha => setAccount({ ...account, senha })} />
          <View style={styles.row}>
            <Button title={registering ? 'Cadastrar' : 'Entrar'} disabled={busy} onPress={() => perform(async () => {
              const dados = await request(registering ? '/cadastro' : '/login', { method: 'POST', body: account });
              setAccount(contaVazia);
              setSession(dados);
              navigate('menu');
            })} />
            <Button title={registering ? 'Voltar ao login' : 'Criar conta'} secondary disabled={busy} onPress={() => {
              setAccount({ ...account, senha: '' });
              navigate(registering ? 'login' : 'register');
            }} />
          </View>
        </View>}

        {/* Cardápio */}
        {telaAtual === 'menu' && <>
          <View style={styles.toolbar}>
            <Text style={styles.title}>📋 Cardápio</Text>
            <Button title="+ Novo produto" secondary onPress={() => editProduct()} />
          </View>
          <View style={styles.destaque}><Text style={styles.destaqueText}>🔥 Produtos feitos na hora, todos os dias!</Text></View>
          <Field label="🔎 Buscar produtos" placeholder="Ex.: queijo ou cafe" value={query} onChangeText={setQuery} />
          {loading && <ActivityIndicator color="#b45309" />}
          {!loading && !filtered.length && !notice && <Text style={styles.muted}>Nenhum produto encontrado.</Text>}
          {filtered.map(item => <View key={item.id} style={styles.panel}>
            <View style={styles.toolbar}>
              <Text style={styles.itemTitle}>{item.nome}</Text>
              <Preco valor={money(Math.round(item.preco * 100))} />
            </View>
            <Text style={styles.muted}>{item.descricao}</Text>
            <View style={styles.row}>
              <Button title="Adicionar" disabled={(cart[item.id] || 0) >= 99} onPress={() => alterarQuantidade(item.id, 1)} />
              <Button title="Detalhes" secondary onPress={() => { setSelected(item); navigate('details'); }} />
            </View>
          </View>)}
        </>}

        {/* Detalhes do produto */}
        {telaAtual === 'details' && selected && <View style={styles.panel}>
          <Text style={styles.title}>{selected.nome}</Text>
          <Text style={styles.muted}>{selected.descricao || 'Sem descrição.'}</Text>
          <Preco valor={money(Math.round(selected.preco * 100))} />
          <View style={styles.row}>
            <Button title="Adicionar" disabled={busy || (cart[selected.id] || 0) >= 99} onPress={() => alterarQuantidade(selected.id, 1)} />
            <Button title="Editar" secondary disabled={busy} onPress={() => editProduct(selected)} />
            <Button title="Excluir" secondary disabled={busy} onPress={() => setConfirmDelete(true)} />
          </View>
          {confirmDelete && <>
            <Text style={styles.noticeText}>Excluir este produto do cardápio?</Text>
            <View style={styles.row}>
              <Button title="Confirmar exclusão" disabled={busy} onPress={() => perform(async () => {
                await request('/produtos/' + selected.id, { method: 'DELETE', token: session.token });
                removerDoCarrinho([selected.id]);
                navigate('menu');
              })} />
              <Button title="Cancelar" secondary disabled={busy} onPress={() => setConfirmDelete(false)} />
            </View>
          </>}
        </View>}

        {/* Formulário de produto */}
        {telaAtual === 'form' && <View style={styles.panel}>
          <Text style={styles.title}>{selected ? '✏️ Editar produto' : '✨ Novo produto'}</Text>
          <Field label="Nome" value={form.nome} maxLength={100} onChangeText={nome => setForm({ ...form, nome })} />
          <Field label="Descrição" value={form.descricao} multiline maxLength={400} onChangeText={descricao => setForm({ ...form, descricao })} />
          <Field label="Preço (R$)" value={form.preco} keyboardType="decimal-pad" onChangeText={preco => setForm({ ...form, preco })} />
          <Button title="Salvar produto" disabled={busy} onPress={saveProduct} />
        </View>}

        {/* Carrinho */}
        {telaAtual === 'cart' && <>
          <Text style={styles.title}>🛒 Carrinho</Text>
          {count === 0 && <View style={styles.panel}><Text style={styles.muted}>Seu carrinho está vazio.</Text></View>}
          {itensCarrinho.map(item => <View style={styles.panel} key={item.id}>
            <View style={styles.toolbar}>
              <Text style={styles.itemTitle}>{item.nome}</Text>
              <Preco valor={money(Math.round(item.preco * 100) * cart[item.id])} />
            </View>
            <View style={styles.row}>
              <Button title="−" secondary onPress={() => alterarQuantidade(item.id, -1)} />
              <Text style={styles.quantidade}>{cart[item.id]}</Text>
              <Button title="+" secondary disabled={cart[item.id] >= 99} onPress={() => alterarQuantidade(item.id, 1)} />
            </View>
          </View>)}
          {!!idsIndisponiveis.length && <View style={styles.panel}>
            <Text style={styles.muted}>O carrinho contém produtos que saíram do cardápio.</Text>
            <Button title="Remover produtos indisponíveis" secondary onPress={() => removerDoCarrinho(idsIndisponiveis)} />
          </View>}
          {!!itensCarrinho.length && <View style={styles.panelTotal}>
            <Text style={styles.itemTitle}>Total: {money(total)}</Text>
            <Button title="Criar pedido" disabled={busy || !!idsIndisponiveis.length} onPress={criarPedido} />
          </View>}
        </>}

        {/* Pedidos */}
        {telaAtual === 'orders' && <>
          <Text style={styles.title}>🧾 Meus pedidos</Text>
          {loading && <ActivityIndicator color="#b45309" />}
          {!loading && !orders.length && !notice && <View style={styles.panel}><Text style={styles.muted}>Você ainda não fez pedidos.</Text></View>}
          {orders.map(pedido => <View style={styles.panel} key={pedido.id}>
            <View style={styles.toolbar}>
              <Text style={styles.itemTitle}>Pedido #{pedido.id}</Text>
              <View style={[styles.statusBadge, pedido.status === 'pago' && styles.statusPago]}>
                <Text style={styles.statusText}>{pedido.status === 'pago' ? '✓ Pago' : 'Pendente'}</Text>
              </View>
            </View>
            {pedido.itens.map(item => <Text style={styles.muted} key={item.produto_id}>{item.quantidade} × {item.nome}</Text>)}
            <Preco valor={money(pedido.total_centavos)} />
            {pedido.status === 'pendente' && <Button title="Simular pagamento" disabled={busy || loading} onPress={() => simularPagamento(pedido.id)} />}
          </View>)}
        </>}

        <Text style={styles.footer}>Pastelaria da Vila · 2026</Text>
      </ScrollView>
    </SafeAreaView>
  );
}
