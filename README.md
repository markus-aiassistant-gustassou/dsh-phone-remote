# Celular remoto (dsh-phone-remote)

Painel do DSH que espelha a tela de um Android conectado por ADB e permite
controlá-lo: toque, arrasto, texto, voltar, início e enter.

## O que ele faz

- Mostra a tela atual do aparelho em um canvas, atualizando a cada ~1 segundo.
- Tem um interruptor **Acesso remoto** que pausa a captura e os comandos sem
  desligar o plugin.
- Converte um toque na imagem em `adb shell input tap` nas coordenadas nativas.
- Converte um arrasto em `adb shell input swipe`.
- Envia texto por `adb shell input text` e teclas por `adb shell input keyevent`.
- Exibe modelo, versão do Android e resolução no cabeçalho do painel.

## Instalação

O pacote é um bundle do DSH. Em um perfil com `plugin_manager`, instale o
diretório:

```text
plugin_manager install_bundle target=/caminho/para/dsh-phone-remote
```

Ou use **Plugins > Add plugin** no DSH Web.

Depois de instalado, o painel aparece na barra lateral como **Celular**.

## Configuração

| Variável | Uso |
|---|---|
| `PHONE_REMOTE_SERIAL` | serial do ADB, por exemplo `ip-do-aparelho:5555` |
| `ADB_SERIAL` | alternativa a `PHONE_REMOTE_SERIAL` |
| `ADB_BIN` | caminho do executável `adb` (padrão: `adb` no PATH) |

Sem as variáveis de serial, o host usa o primeiro aparelho listado em
`adb devices`.

## Rotas do host

Todas ficam sob `/phone-remote` no servidor web do DSH:

| Rota | Método | Corpo |
|---|---|---|
| `/status` | GET | — |
| `/shot` | GET | — (PNG) |
| `/tap` | POST | `{ "x": 540, "y": 437 }` |
| `/swipe` | POST | `{ "x1": 100, "y1": 800, "x2": 100, "y2": 200, "ms": 250 }` |
| `/text` | POST | `{ "text": "texto" }` |
| `/key` | POST | `{ "key": "BACK" }` |
| `/state` | GET/POST | `{ "enabled": false }` |

## Limites

- Telas com `FLAG_SECURE` não podem ser capturadas; o painel mostra um aviso.
- `input text` não cobre todos os caracteres especiais e acentos.
- O host faz um `screencap` a cada atualização; latência típica de 1 a 2
  segundos.
- Com o acesso remoto desligado, `/shot`, `/tap`, `/swipe`, `/text` e `/key`
  respondem 423; o estado fica em `~/.dsh/dsh-phone-remote/state.json`.

## Licença

MIT.
