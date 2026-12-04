terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

provider "aws" {
  region = "us-east-1"
}

resource "aws_s3_bucket" "first_bucket" {
  bucket = "wassim-terraform-ticket-suppor-code-unique"

  tags = {
    Name        = "Terraform Learning Bucket"
    Environment = "Development"
    ManagedBy   = "Terraform"
  }
}