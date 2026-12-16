# GeekCode

Plataforma local de estudo de engenharia de software: 4 fases, 12 aulas e 36 exercícios com testes ocultos em Python, JavaScript e PHP. Sem login, sem nuvem: o progresso fica no `localStorage` do navegador (com backup em `.json` pelo menu `⋯`).

## Requisitos

- Node.js 20.19+ (o JavaScript dos exercícios roda no próprio Node do servidor)
- Python 3.10+ no PATH (`python3`, `python` ou `py -3`)
- PHP 8.1+ no PATH (`php`) — opcional; sem ele o editor mostra como instalar (`winget install PHP.PHP.8.3`)

## Abrindo com dois cliques (GeekCode.exe)

Dê dois cliques em `GeekCode.exe`, na raiz do projeto. Ele confere o Node.js, roda `npm install` na primeira vez, compila o site quando o código mudou, sobe tudo em http://127.0.0.1:3001 e abre o navegador. Deixe a janela preta aberta enquanto estuda; fechá-la encerra o GeekCode. Abrir o exe de novo com ele já rodando só abre o navegador.

Para gerar o exe de novo (depois de mexer em `launcher/GeekCodeLauncher.cs`): `npm run build:exe`. Ele usa o compilador C# que já vem no Windows. O mesmo modo sem o exe é `npm run build` seguido de `npm start`.

O progresso fica salvo por endereço: o que você fizer em `:3001` (exe) não aparece em `:5173` (`npm run dev`) e vice-versa. Para levar de um para o outro, use Exportar/Importar backup no menu `⋯`.

## Rodando em modo de desenvolvimento

```powershell
npm install
npm run dev
```

Abra http://127.0.0.1:5173. O `npm run dev` sobe junto o front (Vite, porta 5173) e o executor (Express, porta 3001, só em 127.0.0.1).

Outros comandos:

- `npm run build`: checagem de tipos e build de produção
- `npm run verify:solutions`: roda as soluções oficiais e os códigos iniciais de todos os exercícios contra os testes (use `-- --only ex-2` para filtrar)

## Arquitetura

- `src/data/`: currículo (fases, aulas, conteúdo, exercícios, testes e soluções)
- `src/harness/`: formato de teste neutro em JSON e os drivers que o interpretam em cada linguagem
- `server/`: executor local (`/api/execute`, `/api/health`), processos isolados em pasta temporária, timeout, limite de saída e fila
- `src/lib/executor.ts`: chama o executor; se ele estiver fora do ar, JavaScript roda num Web Worker do navegador
- `src/store/useProgressStore.ts`: progresso, rascunhos, tentativas e sequência de dias (zustand + `localStorage` versionado)
- `src/components/`: Roadmap, Exercícios, Workspace (Monaco), Conteúdos, Navbar
