# ZaitPay — Versão de Teste para GitHub Pages

Esta pasta contém uma versão **estática** do painel ZaitPay para testes no GitHub Pages. Ela não usa backend, banco de dados, Prisma ou servidor Node. Todas as informações são salvas no navegador por meio de `localStorage`.

## Como testar

Abra `index.html` diretamente ou publique a pasta no GitHub Pages. Para entrar no ambiente de demonstração, use:

| Perfil | E-mail | Senha |
|---|---|---|
| Admin/master | `admin@pay.com` | `123456` |
| Cliente | `loja@tech.com` | `123456` |

## O que funciona localmente

A versão simula login, cadastro, contas Zait e Voltz separadas, números de conta, dashboard administrativo, habilitação de Zait/Voltz por cliente, PIX, boleto, link de pagamento e transferência TED/DOC. As operações alteram apenas a base local do navegador.

## Limitações

Esta versão é apenas para apresentação e teste visual. Ela não processa pagamentos reais, não envia e-mail, não faz KYC real, não usa banco remoto e não compartilha dados entre dispositivos. Para limpar os dados locais, abra o console do navegador e execute:

```js
window.ZaitPayApi.resetLocalDatabase()
```

## Publicação no GitHub Pages

Envie todos os arquivos desta pasta para um repositório GitHub. Em seguida, acesse **Settings > Pages**, selecione a branch desejada e a pasta raiz. O GitHub Pages servirá o `index.html` automaticamente.
