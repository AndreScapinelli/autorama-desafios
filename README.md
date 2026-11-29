# Autorama Mania · Desafios semanais

Este repositório publica o calendário dos desafios semanais do Autorama Mania pelo GitHub Pages.

- `desafios.json`: o calendário e as pistas das próximas semanas, assinados. **Gerado pelo Editor da Unity** (menu **Autorama > Desafios > Publicar…**). Não edite à mão: qualquer mudança invalida a assinatura e o jogo descarta o arquivo.
- `index.html`: uma página simples com as semanas e as pistas.

## Publicar

1. No projeto do jogo, rode **Autorama > Desafios > Conferir calendário**.
2. Rode **Autorama > Desafios > Publicar…**. O arquivo é gravado nesta pasta.
3. Envie para o GitHub:

```
git add desafios.json
git commit -m "Desafios: semanas 2026W49 a 2026W52"
git push
```

O jogo pega a publicação nova em até 10 minutos.

A chave que assina fica só no computador de quem publica, fora de qualquer repositório. Veja a spec técnica no projeto do jogo (`docs/desafios-tecnico.md`, seção 2).

## Placares no site

A Action **Placares** (`.github/workflows/placares.yml`) roda a cada 20 minutos nos servidores do GitHub. Ela lê os placares na página pública da Steam (`steamcommunity.com/stats/<app>/leaderboards/...?xml=1`) e os nomes no perfil público de cada jogador, sem chave nenhuma. O resultado vai para o `placares.json`, que só é commitado quando muda; depois a Action pede um build novo do Pages. O `index.html` mostra os 5 primeiros de cada pista aberta, o placar geral da semana e o resultado final da semana passada.

`ferramentas/placares.js` aceita só as linhas que o jogo também aceita: a versão, a assinatura, a volta mínima (`minimo` no `pagina.json`) e, no geral, os 7 tempos batendo com os placares das pistas. Os nomes dos placares (`board`, `geral`) vêm do `pagina.json`, gravado pelo **Publicar**.

**No Spacewar (480) não funciona:** a Steam não mostra os placares dele em público. A Action roda, avisa e não grava nada, e o site fica sem os tempos. Quando o jogo tiver o AppId próprio, troque `STEAM_APP` no workflow. Confira também se a página `steamcommunity.com/stats/<app>/leaderboards/?xml=1` lista os placares `desafio-*`.

Para rodar na mão: `STEAM_APP=480 node ferramentas/placares.js`, ou **Actions > Placares > Run workflow**.
