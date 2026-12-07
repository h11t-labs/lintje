### Opgelost

- Twee of meer blijvende toasts (`error`, `warning` of met een actie) laten de pagina niet meer vastlopen: ze staan op elkaar in de volgorde waarin ze kwamen, de eerste onderaan. Een toast die sluit, vervaagt eerst en stuurt `lintje-close` daarna, 200 ms later dan voorheen; de toasts erboven glijden naar zijn plaats. Vanaf vijf blijvende toasts staan de nieuwste drie open en de oudere samen in één regel met "Toon alle". (#517)
