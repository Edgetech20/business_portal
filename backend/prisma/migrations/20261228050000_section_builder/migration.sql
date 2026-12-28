-- CreateTable
CREATE TABLE `website_pictures` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `bytes` MEDIUMBLOB NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `website_contacts` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `place` INTEGER NOT NULL,
    `kind` VARCHAR(20) NOT NULL,
    `label` VARCHAR(40) NOT NULL,
    `value` VARCHAR(300) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- The contact details already on the website, so they can be edited
INSERT INTO `website_contacts` (`place`, `kind`, `label`, `value`)
    SELECT 1, 'phone', 'Office', COALESCE((SELECT `value` FROM `website_texts` WHERE `name` = 'phone'), '7797548849');
INSERT INTO `website_contacts` (`place`, `kind`, `label`, `value`)
    SELECT 2, 'email', '', `value` FROM `website_texts` WHERE `name` = 'email' AND `value` <> '';
INSERT INTO `website_contacts` (`place`, `kind`, `label`, `value`)
    SELECT 3, 'address', '', COALESCE((SELECT `value` FROM `website_texts` WHERE `name` = 'address'), 'Burdwan, West Bengal');

-- Sections made before become a text block, with the picture beside it
ALTER TABLE `website_sections` ADD COLUMN `design` MEDIUMTEXT NULL;
INSERT INTO `website_pictures` (`id`, `bytes`) SELECT `id`, `bytes` FROM `website_sections` WHERE `bytes` IS NOT NULL;
UPDATE `website_sections` SET `design` = JSON_OBJECT('blocks', JSON_ARRAY(
    JSON_OBJECT('key', 'text', 'type', 'text', 'span', 12, 'fields', JSON_OBJECT('title', `title`, 'html', `text`)))) WHERE `bytes` IS NULL;
UPDATE `website_sections` SET `design` = JSON_OBJECT('blocks', JSON_ARRAY(
    JSON_OBJECT('key', 'text', 'type', 'text', 'span', 6, 'fields', JSON_OBJECT('title', `title`, 'html', `text`)),
    JSON_OBJECT('key', 'picture', 'type', 'picture', 'span', 6, 'fields', JSON_OBJECT('picture', CONCAT(`id`), 'alt', `alt`)))) WHERE `bytes` IS NOT NULL;
ALTER TABLE `website_sections` MODIFY `design` MEDIUMTEXT NOT NULL, DROP COLUMN `text`, DROP COLUMN `image`, DROP COLUMN `alt`, DROP COLUMN `bytes`;
