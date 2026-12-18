import { type ClientSchema, a, defineData, defineFunction } from '@aws-amplify/backend';

const publishHandler = defineFunction({
  entry: "./publish.js"
})

export const generateShortFunction = defineFunction({
  entry: "./generateShort.ts",
  resourceGroupName: "data"
});

const schema = a.schema({
  History: a
    .model({
      videoName: a.string().required(),
      modelID: a.string().required(),
      shortified: a.boolean().required(),
      stage: a.integer().required(),
      galleries: a.hasMany("Gallery", "historyId"),
      numberOfVideos: a.integer().required(),
      theme: a.string().required(),
      videoLength: a.integer().required(),
      // Cognito identity ID of the uploader. Video files live under
      // videos/{identityId}/{id}/ in S3. Set once on create; cannot be updated.
      identityId: a.string().required()
        .authorization((allow) => [allow.owner().to(['create', 'read', 'delete'])]),
      // Owners cannot reassign ownership to another user.
      owner: a.string().authorization((allow) => [allow.owner().to(['read', 'delete'])]),
    })
    .authorization((allow) => [allow.owner()]),

  Highlight: a.model({
    VideoName: a.string().required(),
    Index: a.string().required(),
    duration: a.integer(),
    Question: a.string(),
    Text: a.string(),
    // Owners cannot reassign ownership to another user.
    owner: a.string().authorization((allow) => [allow.owner().to(['read', 'delete'])]),
  })
  .identifier(['VideoName', "Index"])
  .authorization((allow) => [allow.owner()]),

  Gallery: a.model({
    historyId: a.id().required(),
    highlightId: a.id().required(),
    location: a.string().required(),
    question: a.string(),
    text: a.string(),
    history: a.belongsTo('History', 'historyId'),
    type: a.string().default("gallery"),
    createdAt: a.string(),
    // Owners cannot reassign ownership to another user.
    owner: a.string().authorization((allow) => [allow.owner().to(['read', 'delete'])]),
  })
  .secondaryIndexes((index) => [index('type').sortKeys(['createdAt'])])
  .authorization((allow) => [allow.owner()]),
  
  StageChanged: a.customType({
    videoId: a.string().required(),
    stage: a.integer().required(),
  }),

  publish: a.mutation()
    .arguments({
      videoId: a.string().required(),
      stage: a.integer().required()
    })
    .returns(a.ref("StageChanged"))
    // Called only by the EventBridge rule with its IAM role. Signed-in users
    // cannot call it. Guest (unauthenticated) identities are disabled in
    // backend.ts, so this IAM rule admits only non-Cognito IAM principals.
    .authorization((allow) => [allow.guest()])
    .handler(a.handler.function(publishHandler)),

  receive: a.subscription()
    .for(a.ref('publish'))
    .arguments({
      videoId: a.string().required(),
    })
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.custom({entry: './receive.js'})),

  ShortsInput: a.customType({
    CropHeight: a.integer(),
    CropWidth: a.integer(),
    SectionDuration: a.float(),
    Xoffset: a.float(),
    Yoffset: a.float(),
  }),

  generateShort: a.query()
    .arguments({
      inputs: a.string().required(),
      videoId: a.string().required(),
      highlight: a.integer().required(),
      question: a.string().required(),
    })
    .returns(a.string())
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(generateShortFunction)),

});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  name: "AWS-Shorts",
  authorizationModes: {
    defaultAuthorizationMode: "userPool",
  },
});
