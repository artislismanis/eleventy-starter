# Set up AWS for `npm run deploy`

The deploy script copies `_site/` to a private S3 bucket. It then asks AWS Amplify to publish it. You can set up AWS by script or by hand.

The Amplify app must have no Git repo behind it. The script reuses an app that has the name you type. Check that app for a repo too.

## Set up by script

You need the AWS CLI with admin rights. You also need `jq`. Then run:

```bash
bash scripts/setup-aws.sh
```

It creates or changes:

- The S3 bucket and its bucket policy
- The Amplify app and branch
- An IAM policy, an IAM user and an access key
- A first deploy
- Your own domain, if you ask for it

It prints all six AWS values. Copy `.env.example` to `.env` and paste them in. Never commit `.env`.

## Avoid the script traps

- Answer `n` to the domain question. A failed domain step can lose your keys. Add the domain in the Amplify console later.
- The script may stop after it makes a key. Delete that key in the IAM console. Then run the script again.
- A second run replaces the bucket policy but keeps the old IAM policy. After a change of bucket or region, edit the IAM policy. Do the same if someone made a new Amplify app.
- Each run makes a new access key and AWS allows two. Delete an old key before a third run.
- The first deploy may fail, even where the script says it started. [Deploy](#deploy) once the script ends.

The script also prints an `npm install` line with package names. A plain `npm install` is enough.

## Set up by hand

Create these in AWS:

1. A private S3 bucket.
2. An Amplify app with a branch. In the Amplify console, choose **Upload code**.
3. The bucket policy below.
4. An IAM policy with the rights below.
5. An IAM user with that policy, and an access key for the user.

The bucket policy lets Amplify read the bucket, and blocks plain HTTP:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "Service": "amplify.amazonaws.com" },
      "Action": "s3:ListBucket",
      "Resource": "arn:aws:s3:::<bucket>",
      "Condition": {
        "StringEquals": {
          "aws:SourceAccount": "<account-id>",
          "aws:SourceArn": "arn:aws:amplify:<region>:<account-id>:apps/<app-id>/branches/<branch>"
        }
      }
    },
    {
      "Effect": "Allow",
      "Principal": { "Service": "amplify.amazonaws.com" },
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::<bucket>/*",
      "Condition": {
        "StringEquals": {
          "aws:SourceAccount": "<account-id>",
          "aws:SourceArn": "arn:aws:amplify:<region>:<account-id>:apps/<app-id>/branches/<branch>"
        }
      }
    },
    {
      "Effect": "Deny",
      "Principal": "*",
      "Action": "s3:*",
      "Resource": ["arn:aws:s3:::<bucket>", "arn:aws:s3:::<bucket>/*"],
      "Condition": { "Bool": { "aws:SecureTransport": "false" } }
    }
  ]
}
```

The deploy user needs these rights:

| Actions                                                                                    | Resource                                                         |
| ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------- |
| `s3:PutObject`, `s3:GetObject`, `s3:DeleteObject`, `s3:ListBucket`, `s3:GetBucketLocation` | `arn:aws:s3:::<bucket>` and `arn:aws:s3:::<bucket>/*`            |
| `amplify:StartDeployment`                                                                  | `arn:aws:amplify:<region>:<account-id>:apps/<app-id>/branches/*` |

## Fill in `.env`

| Name                    | Needed     | Default     | Value                                    |
| ----------------------- | ---------- | ----------- | ---------------------------------------- |
| `AWS_ACCESS_KEY_ID`     | yes (1)    | none        | Access key of the deploy user            |
| `AWS_SECRET_ACCESS_KEY` | yes (1)    | none        | Secret of that key                       |
| `S3_BUCKET`             | yes        | none        | Bucket name                              |
| `AWS_REGION`            | no         | `eu-west-2` | Region of the bucket and app             |
| `AMPLIFY_APP_ID`        | to publish | none        | App ID. Without it, files only go to S3. |
| `AMPLIFY_BRANCH_NAME`   | no         | `main`      | Amplify branch, and the folder in S3     |
| `GENERATE_CRITICAL_CSS` | no         | `false`     | Not used by the setup or deploy scripts  |

(1) Not needed where the AWS SDK finds a sign-in elsewhere.

## Deploy

```bash
npm run build
npm run deploy
```

Deploys run from the `main` git branch only. `npm run deploy:force` skips that check.

The script skips Amplify when no files changed. To publish anyway, run `npm run deploy -- --force-amplify`.
