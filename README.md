# Beatball Ultimate

Futebol de discos competitivo (inspirado na jogabilidade de Beatball) com motor próprio em Canvas 2D, bots inteligentes, loja com 230+ itens,
efeitos de gol com pré-visualização, clubes, ligas, passe de temporada e multiplayer em tempo real via Firebase.

## Arquitetura

| Camada | Tecnologia | O que guarda / faz |
| --- | --- | --- |
| Cliente (Next.js App Router) | React + Canvas 2D + WebAudio | Menus, motor de física/render, bots, áudio sintetizado |
| **Servidor autoritativo** | Rotas `/api/*` (Next.js) + PostgreSQL (Drizzle) | Moedas, gemas, XP, inventário, compras, recompensas, missões, passe, clubes, resultados e ranking. **Todo ID token Firebase é verificado no servidor** com as chaves públicas do Google (nenhuma credencial administrativa é usada ou exposta) |
| Firebase Authentication | e-mail/senha, Google, recuperação de senha | Identidade (UID único) |
| Firebase Realtime Database | `database.rules.json` | Presença, salas, códigos, convites, matchmaking e sincronização da partida (inputs → host → snapshots) |
| Firestore | `firestore.rules` | Perfil público e amizades (apenas dados sociais/cosméticos) |
| Firebase Storage | `storage.rules` | Foto de perfil (≤ 2 MB, somente o dono grava) |

### Por que a economia fica no servidor e não no Firestore?
Regras de segurança do Firestore não conseguem impedir que o cliente "invente" saldo ou itens se o cliente puder escrever neles.
Por isso moedas/gemas/inventário/recompensas/ranking só mudam por ações do servidor (`src/lib/server/*`), que validam preço, saldo (débito atômico),
disponibilidade da oferta, idempotência (tabela `claims`) e limites diários. O cliente apenas **pede** a ação.

### Partidas competitivas
- Salas usam um **host** que simula a partida; os demais enviam inputs e interpolam snapshots (com predição do próprio disco).
- O host registra a partida no servidor (`matchStart`) e **cada jogador envia o placar** (`matchFinish`). O servidor só aplica recompensas/PR quando
  **os dois lados reportam o mesmo placar**, a duração é plausível e dentro dos limites diários (por partida, por oponente e por hora). Placar divergente = disputa sem recompensas.
- Limitação honesta: física 100% autoritativa em servidor dedicado (ex.: Colyseus/Agones) não está incluída; hoje o host é confiável para a simulação,
  e o servidor protege **economia e resultados**. Para eliminar a confiança no host, rode a mesma simulação (`src/engine/physics.ts`) em um servidor dedicado.
- Se o host cair, a sala termina (sem migração de host). Jogadores que caem são substituídos por bots até reconectarem.

### Modo offline
Partidas contra bots, copas, liga e desafios funcionam sem internet. Resultados vão para uma fila local com ID único e são reenviados quando houver
conexão; o servidor ignora duplicatas, limita recompensas por dia e valida o placar (plausibilidade).

## Configuração do Firebase (necessária para o online)

A configuração do projeto está em `src/online/firebase.ts` e pode ser sobrescrita por variáveis `NEXT_PUBLIC_FIREBASE_*`.

1. **Authentication** → ative *E-mail/senha* e *Google*; em *Configurações → Domínios autorizados* adicione o domínio do jogo.
2. **Realtime Database** → crie o banco. Se a região não for `us-central1`, defina `NEXT_PUBLIC_FIREBASE_DATABASE_URL`.
3. **Firestore** e **Storage** → ative.
4. Publique as regras: `firebase deploy --only firestore:rules,database,storage --project beatballofc`
5. (Opcional) `FIREBASE_PROJECT_ID` no servidor, se o projeto for diferente de `beatballofc`.

> ⚠ A configuração fornecida contém uma `apiKey` com 40 caracteres (chaves Web têm 39) e um `appId` fora do formato `1:<número>:web:<hash>`.
> O jogo **não simula** conexões: use *Configurações → Diagnóstico Firebase* para ver o resultado real de cada serviço e corrija os valores no Console.

## Desenvolvimento

```bash
npm run dev            # DATABASE_URL em .env
npx drizzle-kit push   # aplica o schema (src/db/schema.ts)
```

Estrutura: `src/game` (catálogo, progressão, competições — compartilhado cliente/servidor), `src/engine` (física, bots, render, áudio, entrada),
`src/online` (Firebase), `src/lib/server` (camada autoritativa), `src/ui` (telas e componentes).
