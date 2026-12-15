const swaggerJsDoc = require("swagger-jsdoc");
const swaggerUi = require("swagger-ui-express");
const env = require("./env");

const swaggerOptions = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "E-commerce API",
      version: "1.0.0",
      description:
        "Comprehensive E-commerce API documentation (MySQL + MongoDB hybrid architecture)",
      contact: {
        name: "Technical Support",
      },
    },
    servers: [
      {
        url: `http://localhost:${env.PORT || 3000}`,
        description: "Development Server",
      },
      {
        url: env.BASE_URL,
        description: "Production Server",
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
        },
        cookieAuth: {
          type: "apiKey",
          in: "cookie",
          name: "token",
        },
      },
    },
    security: [{ bearerAuth: [] }, { cookieAuth: [] }],
  },
  apis: ["./src/modules/**/*.routes.js", "./src/modules/**/*.docs.js"],
};

const swaggerDocs = swaggerJsDoc(swaggerOptions);

const setupSwagger = (app) => {
  // Show only in development
  if (env.NODE_ENV === "production") return;

  app.use(
    "/api-docs",
    swaggerUi.serve,
    swaggerUi.setup(swaggerDocs, {
      customSiteTitle: "Shop API Documentation",
      swaggerOptions: {
        persistAuthorization: true, // Keep token after page refresh
      },
    }),
  );

  console.log(`📚 Swagger UI: http://localhost:${env.PORT}/api-docs`);
};

module.exports = setupSwagger;
