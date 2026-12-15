import type { Schema } from "./resource";
import { SFNClient, StartExecutionCommand } from "@aws-sdk/client-sfn";
import { DynamoDBClient, GetItemCommand } from "@aws-sdk/client-dynamodb";
import { S3Client, HeadObjectCommand } from "@aws-sdk/client-s3";
import {v4 as uuidv4} from 'uuid';

const sfnClient = new SFNClient();
const ddbClient = new DynamoDBClient();
const s3Client = new S3Client();

export const handler: Schema["generateShort"]["functionHandler"] = async (
  event,
  context
) => {
  // User prompt
  const {inputs, videoId, highlight, question} = event.arguments;

  // Only the owner of the History record may generate shorts from it.
  // Amplify stores the owner as "<sub>::<username>".
  const identity = event.identity;
  if (!identity || !("sub" in identity) || !("username" in identity)) {
    throw new Error("Unauthorized");
  }
  const caller = `${identity.sub}::${identity.username}`;

  const history = await ddbClient.send(new GetItemCommand({
    TableName: process.env.HISTORY_TABLE_NAME,
    Key: { id: { S: videoId } },
    ProjectionExpression: "#owner, identityId",
    ExpressionAttributeNames: { "#owner": "owner" },
  }));
  if (history.Item?.owner?.S !== caller) {
    throw new Error("Unauthorized");
  }

  // The identityId on History is set by the client, so confirm it is really
  // the caller's folder: only that identity can write videos/{identityId}/,
  // so RAW.mp4 must already exist there.
  const identityId = history.Item?.identityId?.S;
  if (!identityId) {
    throw new Error("Unauthorized");
  }
  try {
    await s3Client.send(new HeadObjectCommand({
      Bucket: process.env.BUCKET_NAME,
      Key: `videos/${identityId}/${videoId}/RAW.mp4`,
    }));
  } catch {
    throw new Error("Unauthorized");
  }
  
  // Use the GenerateShortStateMachine
  const stateMachineArn = process.env.STATE_MACHINE;
  const videoName = uuidv4()
  try {
    const input = JSON.stringify({
      inputs, videoId, identityId, highlight, question, bucket_name: process.env.BUCKET_NAME, videoName: videoName
    });

    const command = new StartExecutionCommand({
      stateMachineArn: stateMachineArn,
      input: input
    });

    const result = await sfnClient.send(command);

    return JSON.stringify({
      statusCode: 200,
      body: {
        videoName: videoName
      }
    })

  } catch (error) {

    return JSON.stringify({
      statusCode: 500,
      body: error
    })

  }

};
