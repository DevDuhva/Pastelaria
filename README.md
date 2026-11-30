# Pastelaria da Vila

Aplicativo de cardápio e pedidos para a disciplina **Desenvolvimento para Dispositivos Móveis II – INFONET**.

## Tecnologias

- **App:** JavaScript, React Native e Expo.
- **API:** Node.js e Express.
- **Banco:** SQLite (o próprio Node.js já traz o SQLite, sem biblioteca extra).

## Como rodar

No terminal do backend, com Node.js 22 ou mais recente (testado no Node 24):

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

1. Crie uma conta com nome, e-mail e senha.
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

O backend é bem simples: tem só dois arquivos.

- **`backend/database.js`** — cria as tabelas (produtos, usuários, sessões, pedidos e itens) e coloca os seis produtos de exemplo no primeiro acesso.
- **`backend/server.js`** — tem todas as rotas. A função `usuarioLogado` checa o token antes das rotas que precisam de conta.

No app:

- **`frontend/App.js`** — tem as telas e a lógica (buscar, carrinho, pedidos).
- **`frontend/style.js`** — tem só os estilos (cores, bordas, sombras). O `App.js` importa e usa.
- **Pesquisa.** O app compara o que foi digitado com o nome e a descrição de cada produto, sem acentos e sem diferenciar maiúsculas.
- **Carrinho.** Ele guarda uma quantidade para cada ID de produto. Os botões de mais e menos atualizam essa quantidade; quando chega a zero, o item sai do carrinho.
- **Pedido.** Ao criar o pedido, a API busca o preço de cada produto no banco, soma o total e salva o pedido com seus itens.
- **Pagamento simulado.** A API faz um `UPDATE` trocando o status de `pendente` para `pago` e devolve o pedido atualizado para o app mostrar.

> Observação: como é um projeto de aula, a senha fica salva no banco sem criptografia e o token é um texto aleatório simples. Em um sistema real isso não seria feito assim.
