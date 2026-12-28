-- AlterTable
ALTER TABLE `trade_business` ADD COLUMN `gstOn` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `showGstin` BOOLEAN NOT NULL DEFAULT false;
