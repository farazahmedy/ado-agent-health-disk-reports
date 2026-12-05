variable "location" {
  description = "Azure region for Agent Health reporting infrastructure."
  type        = string
  default     = "eastus"
}

variable "environment" {
  description = "Environment name."
  type        = string
  default     = "prod"
}

variable "container_image" {
  description = "Container image running the agent health collector."
  type        = string
  default     = "mcr.microsoft.com/azuredocs/containerapps-helloworld:latest"
}
