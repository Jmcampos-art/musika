# MUSIKA — execução por etapas

## Etapa 0 — Base existente
- React + TypeScript + Vite.
- Interface responsiva inicial, tema claro/escuro e catálogo introdutório.
- A interface atual ainda contém páginas provisórias; não representa a plataforma completa.

## Etapa 1 — Núcleo musical (em implementação)
- [x] Conversão entre frequência, MIDI, nota e cents.
- [x] Construção de escalas por intervalos.
- [x] Detecção de frequência por autocorrelação para alimentar o afinador.
- [x] Agendador de metrônomo com Web Audio API e look-ahead.
- [ ] Integrar os módulos às telas e adicionar testes automatizados.

## Etapa 2 — Conteúdo educacional
- [ ] Cadastro estruturado dos 11 instrumentos.
- [ ] Trilhas por nível, aulas, exercícios e avaliações.
- [ ] Central de teoria musical com exemplos interativos.

## Etapa 3 — Ferramentas e notação
- [ ] Afinador com permissão explícita do microfone, indicação de nota/oitava/Hz/cents.
- [ ] Metrônomo com compassos, subdivisões, volume e sons configuráveis.
- [ ] Treino auditivo com geração de tons e pontuação.
- [ ] Visualização de partituras e tablaturas reais.

## Etapa 4 — Contas e administração
- [ ] Firebase Authentication e Firestore.
- [ ] Progresso persistente por usuário.
- [ ] Painel administrativo e regras de segurança verificadas no backend.

## Critério de conclusão
Um recurso só será marcado como concluído depois de integrado à interface, testado e validado em navegador. Não usar dados fictícios para simular progresso ou recursos de áudio.
