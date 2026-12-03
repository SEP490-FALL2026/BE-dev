-- AlterEnum (separate migration because PostgreSQL forbids using a newly added enum value in the same transaction)
ALTER TYPE "ExchangeRateSource" ADD VALUE 'VCB';
