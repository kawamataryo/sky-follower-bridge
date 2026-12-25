# Guia de Solução de Problemas

## Erros de Autenticação

### Problemas de Login

**Mensagem de Erro:**  
<span class="error-message">Error: Invalid identifier or password</span>

- Na aba **Bluesky**, digite seu handle completo, como `alice.bsky.social` ou seu domínio personalizado.
- Na aba **App Password**, digite seu handle ou endereço de e-mail e o [App Password](https://bsky.app/settings/app-passwords) que você gerou. A senha tem o formato `xxxx-xxxx-xxxx-xxxx` (19 caracteres).

Se você colou os dados de login, confira se há espaços ou caracteres extras.

Se a mensagem de erro pedir que você recarregue a página, feche e reabra a janela da extensão e tente fazer login novamente. Se o erro persistir, reinicie o navegador e tente outra vez.

::: tip Dicas Úteis
Não confunda o App Password com o "password name" mostrado nas configurações.
Como criar um novo App Password:

1. [Navegue para a seção App Passwords](https://bsky.app/settings/app-passwords)
2. Clique em "Add App Password"
3. Clique em "Create App Password"
4. Copie a senha gerada de 19 caracteres
:::

Se você relatar um problema de login, informe apenas o nome e a versão do navegador e a mensagem de erro sem dados pessoais. Não compartilhe senhas, códigos de verificação nem endereços de e-mail.

---

### Autenticação de Dois Fatores Necessária

**Mensagem de Erro:**  
<span class="error-message">Error: Two-factor authentication required</span>

Se a extensão pedir um código de verificação, confira seu e-mail. Digite o código na extensão e tente fazer login novamente. Mantenha a autenticação de dois fatores ativada.

## Erros de Limite de Taxa

**Mensagem de Erro:**  
<span class="error-message">Error: Rate limit error</span>

**Solução:**
1. A API do Bluesky tem os seguintes limites ([documentação oficial](https://docs.bsky.app/docs/advanced-guides/rate-limits)):
   - Até 5.000 pontos por hora (aproximadamente 1.666 novas ações)
   - Até 35.000 pontos por dia
   - Pontos por ação:
     - Criar: 3 pontos
     - Atualizar: 2 pontos
     - Excluir: 1 ponto
2. Se você atingir o limite, aguarde até que o limite seja redefinido
3. Clique no botão "Restart" para tentar novamente

::: warning
A versão publicada no Firefox frequentemente encontra erros de limite de taxa. Se você encontrar um erro, tente no Chrome.
:::

::: tip
A maioria dos usuários não atingirá esses limites durante o uso normal. No entanto, tenha cuidado ao realizar ações em massa, como seguir muitos usuários ou curtir muitas postagens em um curto período.
:::

## Erros de Página

### Página Inválida

**Mensagem de Erro:**  
<span class="error-message">Error: Invalid page. please open the 𝕏 following or blocking or list page.</span>

**Solução:**
Use a extensão apenas nestas páginas do 𝕏 (Twitter):
- Página de Seguindo ([x.com/following](https://x.com/following))
- Página de Bloqueio ([x.com/settings/blocked/all](https://x.com/settings/blocked/all))
- Página de Membros da Lista (`x.com/i/lists/<list_id>/members`)

ou verifique as permissões da extensão na página de extensões.
As permissões do site devem ser como abaixo:

<img src="/images/site_permissions.png" alt="site permissions" width="500"/>

## Problemas de Varredura

### O botão View Detected Users não funciona

Por algum motivo, o botão View Detected Users pode não funcionar.

**Solução:**
1. Clique com o botão direito no ícone da extensão e selecione "Opções"
2. A página de resultados será exibida

<img src="/images/click-option.png" alt="clicar em opção" width="500"/>

### Varredura Para Cedo

A varredura para antes de chegar ao final da página

**Solução:**
1. Clique em "Resume Scanning" para continuar
2. A varredura parará automaticamente quando chegar ao final da página
3. Você pode clicar em "Stop Scanning and View Results" a qualquer momento

### Nenhum Usuário Encontrado

Nenhum usuário do Bluesky detectado após a varredura

**Solução:**
1. Certifique-se de que você está logado corretamente
2. Tente varrer novamente - alguns usuários podem não ser detectados na primeira passagem
3. Verifique se os usuários do 𝕏 vincularam suas contas do Bluesky em seus perfis

## Outros Problemas

Se você encontrar erros inesperados:

1. Recarregue a página
2. Tente a operação novamente
3. Se o problema persistir, você pode:
   - [Criar um problema](https://github.com/kawamataryo/sky-follower-bridge/issues) com:
     - A mensagem de erro exata
     - O que você estava tentando fazer
     - O tipo e a versão do seu navegador
     - Quaisquer capturas de tela relevantes
   - Ou mencionar [@kawamataryo.bsky.social](https://bsky.app/profile/kawamataryo.bsky.social) no Bluesky 
