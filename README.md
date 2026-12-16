# Celular remoto (dsh-phone-remote)

Painel do DSH que espelha a tela de um Android conectado por ADB e permite
controlá-lo: toque, arrasto, texto, voltar, início e enter.

## O que ele faz

- Mostra a tela do aparelho ao vivo em um canvas, por vídeo H.264 (720x1600 a
  2,5 Mbps) decodificado no navegador com MediaSource. O primeiro quadro chega
  em ~0,5 s e as mudanças seguintes em ~0,3 a 0,4 s depois da resposta do
  comando, em rede local (~0,4 a 0,5 s desde o comando).
- Tem um interruptor **Acesso remoto** que pausa a captura e os comandos sem
  desligar o plugin; o botão de engrenagem no canto superior direito abre a
  página de configurações do plugin no DSH.
- Converte um toque na imagem em `adb shell input tap` nas coordenadas nativas.
- Converte um arrasto em `adb shell input swipe`.
- Envia texto por `adb shell input text` e teclas por `adb shell input keyevent`.
- Exibe modelo, versão do Android e resolução no cabeçalho do painel.
- Se o navegador não tiver MediaSource ou o vídeo falhar, cai para captura por
  screenshots, sem a pausa de 900 ms entre quadros.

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
| `/stream` | GET | — (vídeo H.264 em MP4 fragmentado, com prefixo de tamanho de 4 bytes por mensagem) |
| `/tap` | POST | `{ "x": 540, "y": 437 }` |
| `/swipe` | POST | `{ "x1": 100, "y1": 800, "x2": 100, "y2": 200, "ms": 250 }` |
| `/text` | POST | `{ "text": "texto" }` |
| `/key` | POST | `{ "key": "BACK" }` |
| `/state` | GET/POST | `{ "enabled": false }` |

## Limites

- Telas com `FLAG_SECURE` não podem ser capturadas; o painel mostra um aviso.
- `input text` não cobre todos os caracteres especiais e acentos.
- O vídeo usa `screenrecord --output-format=h264` no aparelho. Quando a tela
  fica parada o codificador não manda quadros novos; o canvas mantém o último
  desenhado. O processo é renovado automaticamente a cada 180 s, o que gera um
  novo quadro-chave.
- A captura por screenshots continua disponível como reserva; cada quadro
  ainda custa ~3 s por causa do PNG de ~3 MB pelo ADB por Wi-Fi.
- Com o acesso remoto desligado, `/shot`, `/tap`, `/swipe`, `/text`, `/key` e
  `/stream` respondem 423; o estado fica em `~/.dsh/dsh-phone-remote/state.json`.

## Licença

MIT.
