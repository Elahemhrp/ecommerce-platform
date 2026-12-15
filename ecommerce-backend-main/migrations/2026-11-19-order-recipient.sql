-- Run once on production MySQL (sequelize.sync({alter:true}) only runs when NODE_ENV=development).
-- Adds the recipient phone/name and delivery note that the user frontend now sends at checkout.
ALTER TABLE `Orders`
  ADD COLUMN `recipientName`  VARCHAR(120) NULL AFTER `estimatedDelivery`,
  ADD COLUMN `recipientPhone` VARCHAR(15)  NULL AFTER `recipientName`,
  ADD COLUMN `deliveryNote`   TEXT         NULL AFTER `recipientPhone`;
