import swaggerJSDoc from "swagger-jsdoc";

const port = process.env.PORT || "5000";

export const swaggerSpec = swaggerJSDoc({
  definition: {
    openapi: "3.0.3",
    info: {
      title: "CollabSpace API",
      version: "1.0.0",
      description: "API documentation for CollabSpace authentication and core contracts.",
    },
    servers: [
      {
        url: `http://localhost:${port}`,
        description: "Local development server",
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
        },
      },
      schemas: {
        ErrorResponse: {
          type: "object",
          required: ["success", "error"],
          properties: {
            success: { type: "boolean", example: false },
            error: {
              type: "object",
              required: ["code", "message"],
              properties: {
                code: { type: "string", example: "VALIDATION_ERROR" },
                message: { type: "string", example: "Invalid request data" },
                details: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      field: { type: "string", example: "email" },
                      message: { type: "string", example: "Invalid email address." },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
  apis: ["./src/modules/auth/authRoutes.ts", "./dist/modules/auth/authRoutes.js"],
});