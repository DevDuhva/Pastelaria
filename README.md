# 🥐 Pastelaria da Vila

Aplicativo mobile de uma pastelaria, feito para o projeto final da disciplina
**Desenvolvimento para Dispositivos Móveis II – INFONET**.

A ideia é simples: o app mostra o **cardápio** (produtos e preços) que vem de uma
**API**, que por sua vez lê os dados de um **banco de dados**. Assim a gente
conecta as três camadas: frontend, backend e banco.

## Tecnologias usadas

| Camada | Tecnologia |
| --- | --- |
| Frontend | React Native (com Expo) |
| Backend / API | Node.js + Express |
| Banco de dados | SQLite (arquivo local, `pastelaria.db`) |

## Estrutura do projeto

```
Pastelaria/
├── backend/
│   ├── package.json     # dependências do servidor
│   ├── database.js      # cria o banco e a tabela de produtos
│   ├── server.js        # rotas da API
│   └── .gitignore
└── frontend/
    ├── App.js           # tela do cardápio
    ├── app.json         # configurações do Expo
    ├── index.js         # arquivo de entrada
    ├── assets/          # ícones do app
    └── .gitignore
```

## Como rodar

### 1. Backend (API)

Precisa ter o **Node.js 22 ou mais novo** instalado.

```bash
cd backend
npm install
npm start
```

Se tudo der certo, aparece no terminal:

```
API da pastelaria rodando em http://localhost:3000
```

Para testar no navegador, acesse **http://localhost:3000/produtos**.
Você deve ver a lista de produtos em JSON.

> Na primeira vez, o arquivo `pastelaria.db` é criado automaticamente com
> alguns produtos de exemplo.

### 2. Descobrir o IP da máquina

Para o celular conseguir falar com a API, os dois precisam estar na **mesma
rede Wi-Fi** e o app precisa saber o IP do computador.

No Windows, abra o terminal e digite:

```bash
ipconfig
```

Procure por **IPv4** (algo como `192.168.1.10`). Anote esse número.

### 3. Frontend (app)

```bash
cd frontend
npm install
npm start
```

Vai aparecer um QR Code no terminal. Instale o app **Expo Go** no celular e
escaneie o QR Code.

**Antes de rodar**, abra o arquivo `frontend/App.js` e troque a linha do IP:

```js
const API_URL = 'http://192.168.1.10:3000/produtos'; // <- coloque SEU IP aqui
```

Dicas:
- **Celular físico:** use o IP da máquina (`192.168.x.x`).
- **Emulador Android:** use `http://10.0.2.2:3000/produtos`.
- **Simulador iOS (Mac):** `http://localhost:3000/produtos` funciona.
- Se o Windows perguntar, **permita o Node.js no firewall** (marque as
  redes privadas).

## Rotas da API

| Método | Rota | O que faz |
| --- | --- | --- |
| GET | `/produtos` | Lista todos os produtos |
| GET | `/produtos/:id` | Busca um produto pelo id |
| POST | `/produtos` | Cadastra um produto novo |
| PUT | `/produtos/:id` | Atualiza um produto |
| DELETE | `/produtos/:id` | Apaga um produto |

Exemplo de produto que pode ser enviado no POST:

```json
{
  "nome": "Pastel de palmito",
  "descricao": "Palmito com cebola e tomate",
  "preco": 8.5
}
```

## O que já está pronto (apresentação parcial)

- ✅ Banco de dados criado com produtos de exemplo
- ✅ API funcionando com as rotas de listar, criar, editar e apagar
- ✅ App React Native mostrando o cardápio, com loading e mensagem de erro
- ✅ Frontend conversando com o backend de verdade

## Próximos passos (apresentação final)

- [ ] Tela para cadastrar novos produtos pelo app (usando o POST)
- [ ] Botão para editar e apagar produtos
- [ ] Tela de detalhes do produto
- [ ] Melhorar o visual / colocar imagens dos produtos

## Como entregar no GitHub

O projeto já é um repositório Git. Coloque as alterações e envie:

```bash
git add .
git commit -m "Esqueleto do projeto: API e app do cardápio"
git push origin main
```

Depois é só copiar o link do repositório e entregar junto com este README.
