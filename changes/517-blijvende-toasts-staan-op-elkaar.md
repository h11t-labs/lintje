### Opgelost

- Twee of meer blijvende toasts (`error`, `warning` of met een actie) laten de pagina niet meer vastlopen: ze staan op elkaar in de volgorde waarin ze kwamen, de eerste onderaan. Een toast die sluit, vervaagt eerst en stuurt `lintje-close` daarna, 200 ms later dan voorheen; de toasts erboven glijden naar zijn plaats. Toasts zijn compacter (kleine tekst, 8 px ertussen). Vanaf vijf blijvende toasts staan de nieuwste drie open en liggen de oudere eronder, met twee randen en de link "+n meldingen" die ze opent. (#517)
