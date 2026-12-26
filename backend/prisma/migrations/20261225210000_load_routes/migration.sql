-- Each load has its own route, and one party can have several loads on a lorry
ALTER TABLE `loads`
    ADD COLUMN `from` VARCHAR(60) NOT NULL DEFAULT '',
    ADD COLUMN `to` VARCHAR(60) NOT NULL DEFAULT '',
    ADD COLUMN `loadAt` VARCHAR(200) NOT NULL DEFAULT '',
    ADD COLUMN `unloadAt` VARCHAR(200) NOT NULL DEFAULT '',
    DROP PRIMARY KEY,
    ADD PRIMARY KEY (`tripId`, `place`);
UPDATE `loads` JOIN `trips` ON `trips`.`id` = `loads`.`tripId` SET `loads`.`from` = `trips`.`from`, `loads`.`to` = `trips`.`to`, `loads`.`loadAt` = `trips`.`loadAt`, `loads`.`unloadAt` = `trips`.`unloadAt`;
ALTER TABLE `loads`
    ALTER COLUMN `from` DROP DEFAULT,
    ALTER COLUMN `to` DROP DEFAULT,
    ALTER COLUMN `loadAt` DROP DEFAULT,
    ALTER COLUMN `unloadAt` DROP DEFAULT;
ALTER TABLE `trips` DROP COLUMN `from`, DROP COLUMN `to`, DROP COLUMN `loadAt`, DROP COLUMN `unloadAt`;
