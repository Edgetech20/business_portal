-- CreateTable
CREATE TABLE `website_texts` (
    `name` VARCHAR(30) NOT NULL,
    `value` VARCHAR(300) NOT NULL,

    PRIMARY KEY (`name`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `website_questions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `place` INTEGER NOT NULL,
    `question` VARCHAR(150) NOT NULL,
    `answer` VARCHAR(500) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `website_sections` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `place` INTEGER NOT NULL,
    `title` VARCHAR(100) NOT NULL,
    `text` TEXT NOT NULL,
    `image` VARCHAR(20) NOT NULL,
    `alt` VARCHAR(200) NOT NULL,
    `bytes` MEDIUMBLOB NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- The questions already on the website, so they can be edited
INSERT INTO `website_questions` (`place`, `question`, `answer`) VALUES
    (1, 'What do you need from me?', 'Where to pick up, where to drop, what the goods are and how heavy. A call or a WhatsApp message is enough.'),
    (2, 'Who do I pay?', 'The transporter whose lorry carries your goods. The freight is settled between the two of you.'),
    (3, 'What does Joy Guru charge me?', 'Nothing. The transporter pays our brokerage for the booking.'),
    (4, 'What if my load does not fill a lorry?', 'It can share one. A lorry can take up to six loads, each with its own pickup and drop.');
