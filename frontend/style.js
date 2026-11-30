// style.js - todos os estilos do app ficam aqui
import { StyleSheet } from 'react-native';

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff8ed' },

  page: {
    width: '100%', maxWidth: 620, alignSelf: 'center',
    padding: 16, paddingTop: 26, paddingBottom: 30, gap: 14,
  },

  // Cabeçalho
  header: {
    backgroundColor: '#fbbf24', padding: 20, borderRadius: 14,
    borderWidth: 1, borderColor: '#f59e0b',
    elevation: 3, shadowColor: '#b45309', shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2, shadowRadius: 5,
  },
  brand: { color: '#451a03', fontSize: 25, fontWeight: 'bold' },
  tagline: { color: '#78350f', marginTop: 4, fontSize: 13, fontStyle: 'italic' },
  subtitle: { color: '#78350f', marginTop: 8, fontSize: 15, fontWeight: 'bold' },

  nav: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },

  // Textos
  title: { color: '#451a03', fontSize: 22, fontWeight: 'bold' },
  itemTitle: { color: '#451a03', fontSize: 18, fontWeight: 'bold' },
  muted: { color: '#78716c', fontSize: 15, lineHeight: 21 },

  // Cartões
  panel: {
    backgroundColor: '#fff', borderColor: '#f3dfb6', borderWidth: 1, borderRadius: 14,
    padding: 16, gap: 10,
    elevation: 2, shadowColor: '#92400e', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1, shadowRadius: 4,
  },
  panelTotal: {
    backgroundColor: '#fffbeb', borderColor: '#fbbf24', borderWidth: 2, borderRadius: 14,
    padding: 16, gap: 12,
  },
  destaque: {
    backgroundColor: '#fef3c7', borderRadius: 10, padding: 12,
    borderLeftWidth: 4, borderLeftColor: '#f59e0b',
  },
  destaqueText: { color: '#92400e', fontSize: 14, fontWeight: 'bold' },

  // Linhas e campos
  toolbar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  field: { gap: 6 },
  label: { color: '#78350f', fontWeight: 'bold', fontSize: 14 },
  input: {
    borderWidth: 1, borderColor: '#e7d5b5', backgroundColor: '#fffdf8', color: '#451a03',
    borderRadius: 10, padding: 12, fontSize: 16,
  },

  // Botões
  button: {
    alignSelf: 'flex-start', justifyContent: 'center', alignItems: 'center',
    minHeight: 44, backgroundColor: '#f59e0b', paddingHorizontal: 14, paddingVertical: 9,
    borderRadius: 10,
    elevation: 2, shadowColor: '#b45309', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2, shadowRadius: 3,
  },
  buttonSecondary: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#fcd34d' },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: '#fff', fontSize: 14, fontWeight: 'bold' },
  buttonTextSecondary: { color: '#92400e' },

  // Preço e status
  priceBadge: { backgroundColor: '#fef3c7', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 5 },
  price: { color: '#b45309', fontSize: 16, fontWeight: 'bold' },
  quantidade: { color: '#451a03', fontSize: 17, fontWeight: 'bold', minWidth: 24, textAlign: 'center' },
  statusBadge: { backgroundColor: '#fef3c7', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 },
  statusPago: { backgroundColor: '#dcfce7' },
  statusText: { color: '#92400e', fontSize: 13, fontWeight: 'bold' },

  // Avisos e rodapé
  notice: {
    backgroundColor: '#fee2e2', borderRadius: 10, padding: 12,
    borderLeftWidth: 4, borderLeftColor: '#ef4444',
  },
  noticeText: { color: '#991b1b', fontSize: 14, lineHeight: 20 },
  footer: { textAlign: 'center', color: '#a8a29e', fontSize: 12, marginTop: 10 },
});

export default styles;
