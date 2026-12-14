# Celular remoto

Espelha a tela do Moto G52 dentro do DSH e envia comandos de toque, arrasto,
texto e teclas pelo ADB já conectado ao aparelho.

## Como usar

1. Abra o painel **Celular** na barra lateral.
2. A imagem da tela aparece no painel e se atualiza sozinha.
3. Toque na imagem para tocar no aparelho. Arraste para deslizar.
4. Use os botões **Voltar**, **Início** e **Enter**, e o campo de texto para
   digitar no aparelho.
5. O interruptor **Acesso remoto** no cabeçalho pausa a captura e os comandos
   sem desligar o plugin. O estado fica salvo e sobrevive a reinícios.

## Limites

- A tela precisa aceitar captura. Telas protegidas por FLAG_SECURE, como o
  QR de autenticação híbrida do Google, aparecem como erro.
- O serial do ADB vem de `PHONE_REMOTE_SERIAL` ou `ADB_SERIAL`; sem eles, o
  host usa o primeiro aparelho de `adb devices`.
- A digitação usa `adb shell input text`, que não cobre todos os caracteres
  especiais e acentos.
