import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  ActivityIndicator,
  SafeAreaView,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';

// ⚠️ MUDE AQUI: coloque o IP da sua máquina (veja o README).
// Exemplo: 'http://192.168.1.10:3000/produtos'
// Se estiver no Android, use 'http://10.0.2.2:3000/produtos'
const API_URL = 'http://192.168.1.10:3000/produtos';

// Transforma 8 (número) em "R$ 8,00" (texto)
function formatarPreco(valor) {
  return 'R$ ' + valor.toFixed(2).replace('.', ',');
}

export default function App() {
  // useState guarda os dados usados pela tela
  const [produtos, setProdutos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [deuErro, setDeuErro] = useState(false);

  // useEffect roda assim que a tela abre e busca os produtos na API
  useEffect(() => {
    fetch(API_URL)
      .then((resposta) => resposta.json())
      .then((dados) => {
        setProdutos(dados);
        setCarregando(false);
      })
      .catch((erro) => {
        console.log('Erro ao buscar produtos:', erro);
        setDeuErro(true);
        setCarregando(false);
      });
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />

      <View style={styles.cabecalho}>
        <Text style={styles.titulo}>Pastelaria da Vila</Text>
        <Text style={styles.subtitulo}>Cardápio do dia</Text>
      </View>

      {/* Enquanto carrega, mostra um "loading" */}
      {carregando && (
        <View style={styles.centro}>
          <ActivityIndicator size="large" color="#d97706" />
          <Text style={styles.textoCentro}>Carregando cardápio...</Text>
        </View>
      )}

      {/* Se a API estiver desligada, avisa o usuário */}
      {deuErro && (
        <View style={styles.centro}>
          <Text style={styles.textoCentro}>
            Não foi possível carregar o cardápio.
            {'\n'}Confira se a API está ligada e se o IP está correto.
          </Text>
        </View>
      )}

      {/* Lista os produtos que vieram do banco de dados */}
      {!carregando && !deuErro && (
        <FlatList
          data={produtos}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.lista}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Text style={styles.nome}>{item.nome}</Text>
              <Text style={styles.descricao}>{item.descricao}</Text>
              <Text style={styles.preco}>{formatarPreco(item.preco)}</Text>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fffaf0',
  },
  cabecalho: {
    backgroundColor: '#fbbf24',
    padding: 24,
    paddingTop: 32,
  },
  titulo: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#451a03',
  },
  subtitulo: {
    fontSize: 15,
    color: '#78350f',
    marginTop: 4,
  },
  lista: {
    padding: 16,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#fde68a',
  },
  nome: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#451a03',
  },
  descricao: {
    fontSize: 14,
    color: '#78716c',
    marginTop: 4,
  },
  preco: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#b45309',
    marginTop: 8,
  },
  centro: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  textoCentro: {
    marginTop: 12,
    color: '#78716c',
    textAlign: 'center',
    lineHeight: 22,
  },
});
