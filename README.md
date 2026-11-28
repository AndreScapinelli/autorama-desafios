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
