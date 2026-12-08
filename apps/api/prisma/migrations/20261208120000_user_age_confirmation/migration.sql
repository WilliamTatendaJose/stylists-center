-- When the person confirmed they are 18 or older. Null until they answer in the app.
ALTER TABLE "User" ADD COLUMN "ageConfirmedAt" TIMESTAMP(3);
