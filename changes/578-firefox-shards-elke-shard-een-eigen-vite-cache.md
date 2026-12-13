### Opgelost

- De vier Firefox-shards van de CI hebben elk een eigen Vite-cache. Ze deelden er één en hernoemden
  daar soms tegelijk dezelfde map, waarna de job uitviel terwijl de code goed was. (#578)
