@description('Azure region for agent telemetry storage and Log Analytics')
param location string = resourceGroup().location

@description('Storage account name for agent report archives')
param storageAccountName string = 'stadoagentrpts${uniqueString(resourceGroup().id)}'

resource reportsStorage 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: take(toLower(storageAccountName), 24)
  location: location
  sku: { name: 'Standard_LRS' }
  kind: 'StorageV2'
  properties: {
    minimumTlsVersion: 'TLS1_2'
    supportsHttpsTrafficOnly: true
  }
}

output storageAccountId string = reportsStorage.id
