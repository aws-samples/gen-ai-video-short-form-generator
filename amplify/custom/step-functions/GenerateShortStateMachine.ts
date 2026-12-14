import { IBucket } from 'aws-cdk-lib/aws-s3';
import * as sfn from 'aws-cdk-lib/aws-stepfunctions'
import * as tasks from 'aws-cdk-lib/aws-stepfunctions-tasks'
import { Construct } from 'constructs';
import { ITable } from 'aws-cdk-lib/aws-dynamodb';
import { MakeShortTemplate, CreateBackground } from '../resource';
import { ManagedPolicy, Role, ServicePrincipal } from 'aws-cdk-lib/aws-iam';


type GenerateShortStateMachineProps = {
  bucket: IBucket,
  historyTable: ITable,
  highlightTable: ITable,
  galleryTable: ITable
};

export class GenerateShortStateMachine extends Construct {
  public readonly stateMachine: sfn.StateMachine;
  constructor(scope: Construct, id: string, props: GenerateShortStateMachineProps) {
      super(scope, id);

      const mediaConvertRole = new Role(this, 'MediaConvertRole', {
        assumedBy: new ServicePrincipal('mediaconvert.amazonaws.com'),
      });
      mediaConvertRole.addManagedPolicy(ManagedPolicy.fromAwsManagedPolicyName('AmazonAPIGatewayInvokeFullAccess'));
      mediaConvertRole.addManagedPolicy(ManagedPolicy.fromAwsManagedPolicyName('AmazonS3FullAccess'));

      // lambda
      const createBackgroundFunc = new CreateBackground(this, "CreateBackgroundFunc", {bucket: props.bucket})
      const mediaConvertTemplateFunc = new MakeShortTemplate(this, "MediaConvertTemplateFunc", {
        table: props.galleryTable.tableName,
        historyTable: props.historyTable.tableName
      })

      props.galleryTable.grantReadWriteData(mediaConvertTemplateFunc.handler)
      props.historyTable.grantReadData(mediaConvertTemplateFunc.handler)

      // definition

      const prepareParameters = new sfn.Pass(this, 'PrepareParameters', {
        parameters: {
          "inputs.$": "States.StringToJson($.inputs)",
          "videoId.$": "$.videoId",
          "highlight.$": "$.highlight",
          "bucket_name.$": "$.bucket_name",
          "question.$": "$.question",
          "videoName.$": "$.videoName",
        },
      });

      const createBackground = new tasks.LambdaInvoke(this, 'CreateBackground', {
        lambdaFunction: createBackgroundFunc.handler,
        payload: sfn.TaskInput.fromJsonPathAt("$"),
        resultPath: sfn.JsonPath.DISCARD
      });

      const mediaConvertTemplate = new tasks.LambdaInvoke(this, 'MediaConvertTemplate', {
        lambdaFunction: mediaConvertTemplateFunc.handler,
        payload: sfn.TaskInput.fromJsonPathAt("$"),
        resultSelector: {
          "template.$": "States.StringToJson($.Payload.body)",
        },
        resultPath: "$.result"
      });
      const mediaConvertFinalJob = new tasks.MediaConvertCreateJob(this, 'MediaConvertFinalJob', {
        createJobRequest: {
          "Role": mediaConvertRole.roleArn,
          "Settings": {
            "Inputs.$": "$.result.template.inputTemplate",
            "OutputGroups.$": "$.result.template.outputTemplate",
            "TimecodeConfig": {
              "Source": "ZEROBASED"
            }
          },
        },
        resultPath: sfn.JsonPath.DISCARD,
      })

      const definitionBody = prepareParameters
        .next(createBackground)
        .next(mediaConvertTemplate)
        .next(mediaConvertFinalJob)


      // state machine
        
      this.stateMachine = new sfn.StateMachine(this, 'GenerateShortStateMachine', {
        comment: "A Step Function to generate short form video",
        definitionBody: sfn.DefinitionBody.fromChainable(definitionBody)
      });

  }
}