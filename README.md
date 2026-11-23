# Pastelaria da Vila

Aplicativo de cardápio e pedidos para a disciplina **Desenvolvimento para Dispositivos Móveis II – INFONET**.

## Tecnologias

- **App:** JavaScript, React Native e Expo.
- **API:** Node.js e Express.
- **Banco:** SQLite, acessado com `better-sqlite3`.

## Como rodar

No terminal do backend, com Node.js 22 ou mais recente:

```sh
cd backend
npm install
npm start
```

Em outro terminal, na pasta `frontend`:

```sh
cd frontend
npm install
npm start
```

No celular físico, conecte o celular e o computador à mesma rede Wi-Fi. Crie um arquivo `.env.local` na pasta `frontend` e coloque o IPv4 do computador, que pode ser consultado com `ipconfig`:

```dotenv
EXPO_PUBLIC_API_URL=http://192.168.1.10:3000
```

Reinicie o Expo após mudar o endereço e escaneie o QR Code com o Expo Go. O app usa `10.0.2.2:3000` por padrão no emulador Android e `localhost:3000` no simulador iOS.

## Roteiro de demonstração

1. Crie uma conta com nome, e-mail e senha de pelo menos seis caracteres.
2. Busque por **queijo** ou **cafe** para filtrar o cardápio. A busca aceita termos sem acentos.
3. Abra os detalhes de um produto, adicione ao carrinho e ajuste a quantidade.
4. No carrinho, crie o pedido. Em **Pedidos**, ele aparece com o status **Pendente**.
5. Toque em **Simular pagamento** para mudar o status para **Pago**. A operação não faz cobrança.
6. Demonstre o gerenciamento com **Novo produto** e, na tela **Detalhes**, com **Editar** e **Excluir**. Neste projeto de demonstração, qualquer conta cadastrada pode gerenciar o cardápio.

O banco recebe seis produtos de exemplo na inicialização. Contas, pedidos e status ficam salvos no SQLite. Ao abrir o app novamente, entre com a mesma conta para consultar os pedidos.

## Rotas

| Método e rota | Função |
| --- | --- |
| `POST /cadastro`, `POST /login`, `POST /logout` | Conta e sessão |
| `GET /produtos`, `GET /produtos/:id` | Consultar o cardápio |
| `POST /produtos`, `PUT /produtos/:id`, `DELETE /produtos/:id` | Gerenciar produtos |
| `GET /pedidos`, `POST /pedidos` | Consultar e criar pedidos |
| `PATCH /pedidos/:id/pagar` | Confirmar o pagamento simulado |

O logout, o gerenciamento de produtos e as rotas de pedidos exigem o token retornado pelo cadastro ou login no cabeçalho `Authorization: Bearer <token>`.

## Como explicar o código na apresentação

- **Pesquisa.** Em `frontend/App.js`, o app compara o que foi digitado com o nome e a descrição de cada produto. A lista mostra os que contêm o termo.
- **Carrinho.** O app guarda uma quantidade para cada ID de produto. Os botões de mais e menos atualizam essa quantidade. Quando chega a zero, o item sai do carrinho.
- **Pagamento simulado.** Em `backend/orders.js`, a API verifica a conta do pedido e usa um `UPDATE` do SQLite para trocar o status de pendente para pago. O app mostra o status que a API retorna.
