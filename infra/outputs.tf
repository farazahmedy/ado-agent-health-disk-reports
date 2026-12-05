output "storage_account_name" {
  value = azurerm_storage_account.reports.name
}

output "reports_container_name" {
  value = azurerm_storage_container.reports_archive.name
}

output "collector_job_id" {
  value = azurerm_container_app_job.collector.id
}
