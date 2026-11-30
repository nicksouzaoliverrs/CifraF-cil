# Cifra Fácil (PWA)

Editor de cifras no formato do modelo (Consolas/Inconsolata, acordes em laranja, seções `[VERSO 1]`, `2x` em vermelho, A4 em 2 colunas) com exportação em **PDF**, transposição de tom e importação de cifras coladas. Site estático (HTML/JS puro), sem build.

## Como usar o texto
```
[INTRO] Em

[VERSO 1]
Em                    C
Escreva o verso aqui

[REFRÃO] 2x
```
Linhas só com acordes ficam laranja/negrito automaticamente. `[SEÇÃO]` fica em negrito, `2x` em vermelho.

## Rodar local
```
python3 -m http.server 8765   # ou: npx serve
```
Abra http://localhost:8765

## 1) GitHub
```
git remote add origin https://github.com/SEU-USUARIO/cifras-pwa.git
git push -u origin main
```

## 2) Firebase (login + equipe)
1. Console do Firebase > criar projeto > **Authentication** > ativar **Google**.
2. **Firestore Database** > criar (modo produção).
3. Aba **Regras**: cole o conteúdo de `firestore.rules` e publique.
4. **Configurações do projeto > Seus apps > Web**: copie o `firebaseConfig` para `firebase-config.js`.
5. Crie a coleção **`equipe`** e, para cada pessoa da equipe, um documento cujo **ID é o e-mail** (ex.: `joao@gmail.com`), com qualquer campo (ex.: `nome: "João"`). Só quem estiver lá lê e salva cifras compartilhadas.
6. **Authentication > Configurações > Domínios autorizados**: adicione o domínio da Vercel (ex.: `cifras-pwa.vercel.app`).

Enquanto o `firebase-config.js` estiver com `COLE_AQUI`, o app funciona só local (salva no navegador).

## 3) Vercel
1. vercel.com > **Add New > Project** > importe o repositório do GitHub.
2. Framework: **Other**; sem build command; diretório de saída: raiz (`.`).
3. Deploy. A cada `git push`, publica sozinho.

## Equipe: como funciona
- Cada cifra é salva no aparelho. Marcando **Compartilhar com a equipe**, ela vai para o Firestore e aparece para os outros membros.
- Qualquer membro pode corrigir uma cifra compartilhada; só o dono exclui.
- Offline: abre e edita normalmente; sincroniza ao voltar a conexão.

## Fontes
PDF e prévia usam Inconsolata (SIL OFL, em `vendor/`), de largura 0,5 em, parecida com a Consolas do modelo.
