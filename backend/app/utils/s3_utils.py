from app.core.config import settings
from app.core.dependencies import s3_client


def create_multipart_upload(key: str):
    response = s3_client.create_multipart_upload(
        Bucket=settings.S3_BUCKET_NAME, Key=key
    )
    return response["UploadId"]


def generate_presigned_urls(number_of_parts: int, key: str, upload_id: str):
    presigned_urls = []
    for i in range(1, number_of_parts + 1):
        url = s3_client.generate_presigned_url(
            ClientMethod="upload_part",
            Params={
                "Bucket": settings.S3_BUCKET_NAME,
                "Key": key,
                "UploadId": upload_id,
                "PartNumber": i,
            },
            ExpiresIn=3600,
        )
        presigned_urls.append({"part_number": i, "url": url})

    return presigned_urls


def complete_multipart_upload(key: str, upload_id: str, parts: list):
    return s3_client.complete_multipart_upload(
        Bucket=settings.S3_BUCKET_NAME,
        Key=key,
        MultipartUpload={"Parts": parts},
        UploadId=upload_id,
    )


def get_download_url(s3_key: str, filename: str):
    params = {
        'Bucket': settings.S3_BUCKET_NAME,
        'Key': s3_key,
        'ResponseContentDisposition': f"attachment; filename=\"{filename}\""
    }
    
    return s3_client.generate_presigned_url(
        'get_object',
        Params=params,
        ExpiresIn=3600
    )


def delete_object(s3_key: str):
    try:
        response=s3_client.delete_object(Bucket=settings.S3_BUCKET_NAME, Key=s3_key )
        status_code = response.get('ResponseMetadata',{}).get('HTTPStatusCode')

        if status_code==204:
            print(f"Successfully deleted S3 object: {s3_key}")
        else:
            print(f"Unexpected status code {status_code} for delete: {s3_key}")

        return response
    
    except s3_client.exceptions.NoSuchKey:
        return {"status": "not_found", "message": "Object not found in S3"}
    
    except Exception as e:
        error_msg = f"Failed to delete S3 object {s3_key}: {str(e)}"
        raise Exception(error_msg)
